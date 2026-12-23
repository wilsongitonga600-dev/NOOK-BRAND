const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile, spawn } = require("child_process");

const PORT = 3000;
// Only this phone can connect. Set HOST=0.0.0.0 to allow other devices (there is no login).
const HOST = process.env.HOST || "127.0.0.1";
const DB = path.join(__dirname, "nook-player.db");
const MEDIA_DIR = path.join(__dirname, "media");

const HTML = path.join(__dirname, "index.html");

// Songs are played from where they already are, but only from inside this folder.
const MUSIC_ROOT = (() => {
  const wanted = process.env.MUSIC_ROOT || path.join(process.env.HOME, "storage/shared");
  try { return fs.realpathSync(wanted); }
  catch {
    console.error(`❌ Music folder not found: ${wanted}`);
    console.error("In Termux run: termux-setup-storage");
    process.exit(1);
  }
})();
const MEDIA_EXT = /\.(mp3|m4a|aac|wav|ogg|opus|flac|mp4|webm|mov|m4v)$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i;

fs.mkdirSync(MEDIA_DIR, { recursive: true });

function sqlString(v) {
  return String(v ?? "").replace(/'/g, "''");
}

function runSQL(sql, cb) {
  execFile("sqlite3", ["-cmd", ".timeout 5000", "-json", DB, sql], { maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err) {
      console.error("SQLite error:", stderr || err.message);
      return cb(err);
    }
    let data = [];
    try { data = stdout.trim() ? JSON.parse(stdout) : []; }
    catch (e) { console.error("SQLite JSON error:", e.message); }
    cb(null, data);
  });
}

function initDB() {
  const sql = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  artist TEXT DEFAULT '',
  album TEXT DEFAULT '',
  file_path TEXT NOT NULL UNIQUE,
  cover_path TEXT
);

CREATE TABLE IF NOT EXISTS playlists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
  playlist_id INTEGER NOT NULL,
  track_id INTEGER NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, track_id),
  FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
  FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS player_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current_track_id INTEGER,
  position REAL DEFAULT 0,
  volume REAL DEFAULT 1,
  shuffle INTEGER DEFAULT 0,
  repeat_mode TEXT DEFAULT 'off',
  FOREIGN KEY (current_track_id) REFERENCES tracks(id) ON DELETE SET NULL
);

INSERT OR IGNORE INTO playlists(id,name) VALUES(1,'Nook Playlist');
INSERT OR IGNORE INTO player_state(id) VALUES(1);
`;
  runSQL(sql, err => {
    if (err) {
      console.error("❌ Database initialization failed. Is sqlite installed? Run: pkg install sqlite");
      process.exit(1);
    }
    console.log("✓ SQLite database ready");
  });
}

// Inside the music folder, so downloads can be added to the player.
const DOWNLOAD_DIR = process.env.DOWNLOAD_DIR || path.join(MUSIC_ROOT, "mp4");

function download(req, res) {
  // JSON only: other websites cannot send this without permission.
  if (!/^application\/json/.test(req.headers["content-type"] || ""))
    return json(res, 415, {error:"JSON required"});

  body(req, (err, data) => {
    const { url, quality, format } = data || {};
    if (err || !/^https?:\/\//i.test(url || "")) return json(res, 400, {error:"Enter a valid link"});
    if (!["360","480","720","1080","best"].includes(quality)) return json(res, 400, {error:"Pick a quality"});
    const h = quality === "best" ? "" : `[height<=${quality}]`;
    try { fs.mkdirSync(DOWNLOAD_DIR, { recursive: true }); }
    catch (e) { return json(res, 500, {error:e.message}); }

    res.writeHead(200, {"Content-Type":"text/plain; charset=utf-8"});
    const child = spawn("yt-dlp", [
      "--no-playlist",
      "-f", `bv*${h}+ba/b${h}/b`,
      "-S", format === "compat" ? "res,fps,vcodec:h264,acodec:m4a" : "res,fps,vcodec:av01",
      "--merge-output-format", "mp4",
      "-P", DOWNLOAD_DIR,
      "-o", "%(title).150B.%(ext)s",
      "--restrict-filenames", "--newline", "--", url
    ]);
    child.stdout.on("data", d => res.write(d));
    child.stderr.on("data", d => res.write(d));
    child.on("error", e => res.end(`\nERROR: ${e.message}`));
    child.on("close", code => res.end(code === 0 ? "\nDOWNLOAD COMPLETE!" : `\nDOWNLOAD FAILED (exit code ${code})`));
  });
}

function listDownloads(res) {
  try {
    const files = !fs.existsSync(DOWNLOAD_DIR) ? [] : fs.readdirSync(DOWNLOAD_DIR)
      .filter(n => MEDIA_EXT.test(n) && !/\.(f[\w-]+|temp)\.\w+$/i.test(n))
      .map(n => ({ name: n, stat: fs.statSync(path.join(DOWNLOAD_DIR, n)) }))
      .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)
      .map(f => ({ name: f.name, size: f.stat.size }));
    json(res, 200, files);
  } catch (e) { json(res, 500, {error:e.message}); }
}

function json(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-cache"
  });
  res.end(JSON.stringify(data));
}

function body(req, cb) {
  let b = "";
  req.on("data", c => b += c);
  req.on("end", () => {
    try { cb(null, JSON.parse(b || "{}")); }
    catch (e) { cb(e); }
  });
}

function shortName(name) {
  let chars = Array.from(name);
  while (Buffer.byteLength(chars.join("")) > 180) chars.pop();
  return chars.join("");
}

function upload(req, res) {
  const original = path.basename(
    decodeURIComponent(req.headers["x-file-name"] || "unknown")
  );
  const ext = path.extname(original);
  const name = shortName(path.basename(original, ext));
  const stored = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${name}${ext}`;
  const destination = path.join(MEDIA_DIR, stored);

  console.log(`⬇ Uploading: ${original}`);
  const out = fs.createWriteStream(destination);
  req.pipe(out);

  out.on("finish", () => {
    console.log(`✓ Saved: ${stored}`);
    json(res, 201, {
      success: true,
      original_name: original,
      file_name: stored,
      url: `/media/${encodeURIComponent(stored)}`
    });
  });

  out.on("error", e => {
    console.error("File save error:", e);
    json(res, 500, { error: "Could not save media file" });
  });
}

function mime(file) {
  const ext = path.extname(file).toLowerCase();
  return ({
    ".mp3":"audio/mpeg", ".wav":"audio/wav", ".ogg":"audio/ogg",
    ".m4a":"audio/mp4", ".aac":"audio/aac", ".flac":"audio/flac",
    ".opus":"audio/ogg", ".m4v":"video/mp4", ".mp4":"video/mp4", ".webm":"video/webm", ".mov":"video/quicktime",
    ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png",
    ".webp":"image/webp", ".gif":"image/gif"
  })[ext] || "application/octet-stream";
}

// Resolve a path and confirm it is a real file or folder inside MUSIC_ROOT.
function insideRoot(p) {
  try {
    const real = fs.realpathSync(path.resolve(MUSIC_ROOT, p));
    return real === MUSIC_ROOT || real.startsWith(MUSIC_ROOT + path.sep) ? real : null;
  } catch { return null; }
}

function sendFile(req, res, file) {
  let stat;
  try { stat = fs.statSync(file); } catch { stat = null; }
  if (!stat || !stat.isFile()) return json(res, 404, { error: "File not found" });

  const headers = { "Content-Type": mime(file), "Accept-Ranges": "bytes" };
  const m = (req.headers.range || "").match(/bytes=(\d*)-(\d*)/);
  let options = {}, status = 200, length = stat.size;

  if (m) {
    const start = m[1] ? parseInt(m[1], 10) : 0;
    const end = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
    if (start >= stat.size || start > end) { res.writeHead(416); return res.end(); }
    options = { start, end };
    status = 206;
    length = end - start + 1;
    headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
  }

  headers["Content-Length"] = length;
  res.writeHead(status, headers);
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file, options).on("error", () => res.destroy()).pipe(res);
}

function serveMedia(req, res) {
  let requested;
  try { requested = decodeURIComponent(req.url.substring(7)); }
  catch { res.writeHead(400); return res.end(); }
  sendFile(req, res, path.join(MEDIA_DIR, path.basename(requested)));
}

// /stream/<id> and /cover/<id>: serve the original file recorded for a track.
function serveOriginal(req, res, column, allowed, id) {
  runSQL(`SELECT ${column} AS p FROM tracks WHERE id=${id};`, (e, d) => {
    const file = !e && d[0] && d[0].p ? insideRoot(d[0].p) : null;
    if (!file || !allowed.test(file)) return json(res, 404, { error: "File not found" });
    sendFile(req, res, file);
  });
}

// What the page needs, whether a track is an old copy in media/ or an original file.
function present(t) {
  const copied = t.file_path.startsWith("/media/");
  const cover = t.cover_path || "";
  return {
    ...t,
    name: copied ? storedOriginal(t.file_path) : path.basename(t.file_path),
    url: copied ? t.file_path : `/stream/${t.id}`,
    cover_url: !cover ? "" : cover.startsWith("/media/") ? cover : `/cover/${t.id}`
  };
}

function storedOriginal(filePath) {
  return decodeURIComponent(filePath.split("/").pop()).replace(/^\d+-[0-9a-f]{8}-/, "");
}

function browse(res, dir) {
  const real = insideRoot(dir);
  if (!real) return json(res, 404, { error: "Folder not found" });
  let entries;
  try { entries = fs.readdirSync(real, { withFileTypes: true }); }
  catch { return json(res, 403, { error: "Android does not allow opening this folder" }); }
  const visible = entries.filter(x => !x.name.startsWith("."));
  const sort = list => list.map(x => x.name).sort((a, b) => a.localeCompare(b));
  json(res, 200, {
    dir: path.relative(MUSIC_ROOT, real),
    folders: sort(visible.filter(x => x.isDirectory())),
    files: sort(visible.filter(x => x.isFile() && MEDIA_EXT.test(x.name)))
  });
}

function findMedia(dir, found = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
  catch { return found; }
  for (const x of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (x.name.startsWith(".")) continue;
    const full = path.join(dir, x.name);
    if (x.isDirectory()) findMedia(full, found);
    else if (x.isFile() && MEDIA_EXT.test(x.name)) found.push(full);
  }
  return found;
}

// An image beside the song, e.g. "Song.jpg" or "Song_thumb.jpg". Referenced, not copied.
function findCover(file, cache) {
  const dir = path.dirname(file);
  if (!cache.has(dir)) {
    const map = new Map();
    try {
      for (const n of fs.readdirSync(dir)) {
        if (!IMAGE_EXT.test(n)) continue;
        const base = n.replace(IMAGE_EXT, "").toLowerCase();
        map.set(base, path.join(dir, n));
        map.set(base.replace(/[\s_-]*(thumb(nail)?|cover|art(work)?|folder)\s*$/, ""), path.join(dir, n));
      }
    } catch {}
    cache.set(dir, map);
  }
  return cache.get(dir).get(path.basename(file, path.extname(file)).toLowerCase()) || "";
}

const query = sql => new Promise((ok, fail) => runSQL(sql, (e, d) => e ? fail(e) : ok(d)));

// True only when the old copy in media/ is byte-for-byte the same as the original.
function sameFile(a, b) {
  try {
    return fs.statSync(a).size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b));
  } catch { return false; }
}

async function addToLibrary(files) {
  const added = [];
  let relinked = 0;
  const covers = new Map();
  const rows = await query("SELECT id,file_path FROM tracks;");
  const known = new Map(rows.map(r => [r.file_path, r.id]));
  const copies = rows.filter(r => r.file_path.startsWith("/media/"));
  const inPlaylist = id => `INSERT OR IGNORE INTO playlist_tracks(playlist_id,track_id,position)
    VALUES(1,${id},COALESCE((SELECT MAX(position)+1 FROM playlist_tracks WHERE playlist_id=1),0));`;

  for (const file of files) {
    const p = sqlString(file);
    if (known.has(file)) { await query(inPlaylist(Number(known.get(file)))); continue; }

    const ext = path.extname(file);
    const short = shortName(path.basename(file, ext)) + ext;
    const i = copies.findIndex(c => storedOriginal(c.file_path) === short &&
      sameFile(path.join(MEDIA_DIR, path.basename(decodeURIComponent(c.file_path))), file));

    if (i >= 0) {
      // Point the existing track at the original, then drop the duplicate copy.
      const [copy] = copies.splice(i, 1);
      await query(`UPDATE tracks SET file_path='${p}' WHERE id=${copy.id}; ${inPlaylist(copy.id)}`);
      fs.unlinkSync(path.join(MEDIA_DIR, path.basename(decodeURIComponent(copy.file_path))));
      relinked++;
      continue;
    }

    const title = sqlString(path.basename(file, ext));
    const cover = sqlString(findCover(file, covers));
    const d = await query(`INSERT INTO tracks(title,file_path,cover_path) VALUES('${title}','${p}','${cover}');
      SELECT id FROM tracks WHERE file_path='${p}';`);
    await query(inPlaylist(d[0].id));
    added.push(d[0].id);
  }
  return { added, relinked };
}

const server = http.createServer((req, res) => {
  // Stops other websites from reaching the server through a look-alike address.
  if (HOST === "127.0.0.1" && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "")) {
    res.writeHead(403); return res.end();
  }
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && req.url.split("?")[0] === "/") {
    return fs.readFile(HTML, (err, data) => {
      if (err) return json(res, 500, {error:"Could not load Nook Player HTML"});
      res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
      res.end(data);
    });
  }

  if (req.method === "POST" && url.pathname === "/api/download") return download(req, res);
  if (req.method === "GET" && url.pathname === "/api/downloads") return listDownloads(res);

  const reading = req.method === "GET" || req.method === "HEAD";
  if (reading && req.url.startsWith("/media/"))
    return serveMedia(req, res);

  const original = reading && url.pathname.match(/^\/(stream|cover)\/(\d+)$/);
  if (original) {
    return original[1] === "stream"
      ? serveOriginal(req, res, "file_path", MEDIA_EXT, original[2])
      : serveOriginal(req, res, "cover_path", IMAGE_EXT, original[2]);
  }

  if (req.method === "GET" && url.pathname === "/api/browse")
    return browse(res, url.searchParams.get("dir") || "");

  if (req.method === "POST" && url.pathname === "/api/library") {
    if (!(req.headers["content-type"] || "").startsWith("application/json"))
      return json(res, 415, { error: "JSON required" });
    return body(req, (e, b) => {
      if (e) return json(res, 400, { error: "Invalid JSON" });
      let files = [];
      if (typeof b.folder === "string") {
        const dir = insideRoot(b.folder);
        if (dir) files = findMedia(dir);
      } else if (Array.isArray(b.files)) {
        files = b.files.map(f => insideRoot(String(f))).filter(f => f && MEDIA_EXT.test(f));
      }
      addToLibrary(files)
        .then(result => json(res, 201, { found: files.length, ...result }))
        .catch(err => { console.error(err.message); json(res, 500, { error: "Could not add tracks" }); });
    });
  }

  if (req.method === "POST" && req.url === "/api/upload")
    return upload(req, res);

  if (req.method === "GET" && req.url === "/api/tracks") {
    return runSQL(
      `SELECT id,title,artist,album,file_path,cover_path FROM tracks ORDER BY id;`,
      (e,d) => e ? json(res,500,{error:"Failed to read tracks"}) : json(res,200,d)
    );
  }

  if (req.method === "GET" && req.url === "/api/playlist") {
    return runSQL(`
      SELECT t.id,t.title,t.artist,t.album,t.file_path,t.cover_path,pt.position
      FROM playlist_tracks pt JOIN tracks t ON t.id=pt.track_id
      WHERE pt.playlist_id=1 ORDER BY pt.position;
    `,(e,d)=>e?json(res,500,{error:"Failed to read playlist"}):json(res,200,d.map(present)));
  }

  if (req.method === "POST" && req.url === "/api/playlist/tracks") {
    return body(req,(e,b)=>{
      const id=Number(b.track_id);
      if(e || !Number.isInteger(id))
        return json(res,400,{error:"track_id is required"});
      runSQL(`
        INSERT OR IGNORE INTO playlist_tracks(playlist_id,track_id,position)
        VALUES(1,${id},COALESCE((SELECT MAX(position)+1 FROM playlist_tracks WHERE playlist_id=1),0));
      `,err=>err?json(res,500,{error:"Failed to add track"}):json(res,201,{success:true}));
    });
  }

  if (req.method === "DELETE" && req.url.startsWith("/api/playlist/tracks/")) {
    const id=Number(req.url.split("/").pop());
    if(!Number.isInteger(id)) return json(res,400,{error:"Invalid track ID"});
    return runSQL(
      `DELETE FROM playlist_tracks WHERE playlist_id=1 AND track_id=${id};`,
      err=>err?json(res,500,{error:"Failed to remove track"}):json(res,200,{success:true})
    );
  }

  if (req.method === "PUT" && req.url === "/api/playlist") {
    return body(req,(e,b)=>{
      if(e || !Array.isArray(b.track_ids))
        return json(res,400,{error:"track_ids array is required"});
      const ids=b.track_ids.map(Number).filter(Number.isInteger);
      const inserts=ids.map((id,i)=>
        `INSERT OR IGNORE INTO playlist_tracks(playlist_id,track_id,position) VALUES(1,${id},${i});`
      ).join("\n");
      runSQL(`BEGIN; DELETE FROM playlist_tracks WHERE playlist_id=1; ${inserts} COMMIT;`,
        err=>err?json(res,500,{error:"Failed to save playlist order"}):json(res,200,{success:true}));
    });
  }

  if (req.method === "PUT" && req.url.startsWith("/api/tracks/")) {
    const id=Number(req.url.split("/").pop());
    if(!Number.isInteger(id)) return json(res,400,{error:"Invalid track ID"});
    return body(req,(e,b)=>{
      if(e) return json(res,400,{error:"Invalid JSON"});
      const title=sqlString(b.title||""),artist=sqlString(b.artist||"");
      const album=sqlString(b.album||""),cover=sqlString(b.cover_path||"");
      runSQL(`UPDATE tracks SET title='${title}',artist='${artist}',album='${album}',cover_path='${cover}' WHERE id=${id};`,
        err=>err?json(res,500,{error:"Failed to update track"}):json(res,200,{success:true}));
    });
  }

  if (req.method === "GET" && req.url === "/api/player-state") {
    return runSQL(
      `SELECT id,current_track_id,position,volume,shuffle,repeat_mode FROM player_state WHERE id=1;`,
      (e,d)=>e?json(res,500,{error:"Failed to read player state"}):json(res,200,d[0]||{})
    );
  }

  if (req.method === "PUT" && req.url === "/api/player-state") {
    return body(req,(e,b)=>{
      if(e) return json(res,400,{error:"Invalid JSON"});
      const track=b.current_track_id==null?"NULL":Number(b.current_track_id);
      const pos=Number.isFinite(Number(b.position))?Number(b.position):0;
      const vol=Number.isFinite(Number(b.volume))?Number(b.volume):1;
      const shuffle=b.shuffle?1:0;
      const repeat=sqlString(b.repeat_mode||"off");
      runSQL(`UPDATE player_state SET current_track_id=${track},position=${pos},
        volume=${vol},shuffle=${shuffle},repeat_mode='${repeat}' WHERE id=1;`,
        err=>err?json(res,500,{error:"Failed to save player state"}):json(res,200,{success:true}));
    });
  }

  json(res,404,{error:"Route not found"});
});

initDB();

server.on("error", err => {
  if(err.code==="EADDRINUSE") {
    console.error(`❌ Port ${PORT} is already in use.`);
    console.error("Stop the existing Nook server with CTRL+C before starting this one.");
  } else console.error("Server error:",err);
});

server.listen(PORT,HOST,()=>{
  console.log("🎵 Nook Player Server");
  console.log(`Server: http://localhost:${PORT}`);
  console.log(`Database: ${DB}`);
  console.log(`Music folder: ${MUSIC_ROOT}`);
});
