# Nook Player — technical documentation

Nook Player has two operating modes that share the player interface:

1. **Local server mode:** Node.js serves the page and provides the library API. SQLite stores track metadata and playlist order.
2. **GitHub Pages demo mode:** the browser uses the visitor's file picker and IndexedDB. It does not need or connect to the Node.js server.

## Project files

```text
nook-music/
├── index.html        Active dual-mode player interface
├── player.html       Separate server-backed player copy
├── server.js         Local HTTP server and SQLite API
├── README.md         Project overview and screenshots
├── doc.md            Architecture and API reference
├── requirements.md   Installation and runtime requirements
├── screenshots/      Project screenshots used in the README
├── nook-player.db    Created locally by the server; do not commit
└── media/             Created locally for uploaded media; do not commit
```

The local server's `GET /` route serves **`index.html`**. The active page checks its hostname and path: on the GitHub Pages project URL it enables browser-demo mode; when served by the local Node.js server it uses the server API. `player.html` is a separate server-backed copy and is not the file selected by the current `server.js`.

## Technology

| Layer | Technology | Responsibility |
|---|---|---|
| Interface | HTML, CSS and vanilla JavaScript | Player UI, playlist, themes and interactions |
| Local server | Node.js built-in `http`, `fs`, `path` and other core modules | Serves the interface, browses files and exposes JSON routes |
| Local database | SQLite CLI (`sqlite3`) | Track metadata, playlist order and player-state record |
| Browser demo storage | IndexedDB and localStorage | Selected media, playlist and theme in the current browser |
| Playback | HTML `<audio>` and `<video>` elements | Audio and video playback |
| Visualizer | Web Audio API and SVG | Animated frequency bars for audio |
| Tags and artwork | jsmediatags 3.9.7 | Reads audio metadata and embedded cover art |
| Fonts | Fraunces and Inter | Typography |

There are no npm dependencies. The tag reader and web fonts are loaded from CDNs.

## Local server mode

Run from the directory containing `server.js`:

```sh
node server.js
```

The server listens on `127.0.0.1:3000` by default and serves `index.html` at `/`. It creates `nook-player.db` and `media/` if they do not exist.

### Music directory boundary

`MUSIC_ROOT` sets the directory that the server is allowed to browse. Its default is `$HOME/storage/shared`. The server resolves requested paths and checks that they remain inside this root before reading files. On Termux, run `termux-setup-storage` before starting the server.

### How adding tracks works

- In local mode, the folder browser calls `GET /api/browse` and `POST /api/library`.
- The server records original file paths in SQLite; it does not need to copy the original music files into the project.
- The playlist is reconstructed from SQLite when the page loads.
- The page can read audio tags and upload extracted cover art. Uploaded media is stored in `media/`.
- The `/stream/:id` and `/cover/:id` routes serve original files recorded for tracks, with range support for media playback.

### Database tables

| Table | Main columns | Purpose |
|---|---|---|
| `tracks` | `id`, `title`, `artist`, `album`, `file_path`, `cover_path` | Track metadata and source paths |
| `playlists` | `id`, `name` | Playlist records; the initial playlist is “Nook Playlist” |
| `playlist_tracks` | `playlist_id`, `track_id`, `position` | Playlist membership and order |
| `player_state` | `id`, `current_track_id`, `position`, `volume`, `shuffle`, `repeat_mode` | Playback-state fields available in the database |

The current page saves the theme in browser `localStorage`, not in SQLite. The player-state API/table exists, but the current page does not yet use it to resume playback.

## Local server API

| Method and path | Purpose |
|---|---|
| `GET /` | Serve `index.html` |
| `GET /media/:file` | Serve a file from the local `media/` directory |
| `GET /stream/:id` and `HEAD /stream/:id` | Stream a track's original file; supports byte ranges |
| `GET /cover/:id` and `HEAD /cover/:id` | Serve a track's original cover file |
| `GET /api/browse?dir=...` | List folders and supported media files under `MUSIC_ROOT` |
| `POST /api/library` | Add selected file paths or scan a selected folder into the library |
| `POST /api/upload` | Upload a file to the local `media/` directory |
| `GET /api/tracks` | List track records |
| `GET /api/playlist` | Return the saved playlist in order |
| `POST /api/playlist/tracks` | Add a track to the playlist |
| `DELETE /api/playlist/tracks/:id` | Remove a track from the playlist |
| `PUT /api/playlist` | Replace playlist order |
| `PUT /api/tracks/:id` | Update track metadata and cover path |
| `GET /api/player-state` and `PUT /api/player-state` | Read or update the player-state record |

## GitHub Pages demo mode

The project page detects the GitHub Pages hostname and the `/nook-music` path. In this mode, the user selects files or a folder through the browser's file picker. The browser cannot silently scan Android storage.

Selected media and playlist metadata are stored in IndexedDB for that browser profile. The theme preference is stored in localStorage. This data is separate from the local server's SQLite database and is not uploaded to the Node.js server.

Browser storage can be cleared by the user or browser. The demo is therefore useful for trying the interface, but it is not a shared or server-hosted music library.

## Security and data handling

- The local server binds to loopback (`127.0.0.1`) by default.
- There is no authentication. Do not expose it to an untrusted network by setting `HOST=0.0.0.0`.
- File browsing is restricted to the resolved `MUSIC_ROOT`.
- Stop the server before backing up the local database and media directory.
- Do not commit personal music, `nook-player.db`, or the local `media/` directory.

## Known limitations

- The local player depends on the original music files remaining at their recorded paths.
- The database stores track and playlist information; it does not contain the original music files.
- Removing a track from the playlist does not necessarily delete its track record or original file.
- Uploaded cover files can remain in `media/` after a cover is changed.
- Playback position and volume are not currently restored automatically.
- There is no login or multi-user access control.
