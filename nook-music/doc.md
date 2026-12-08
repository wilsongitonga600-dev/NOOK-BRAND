# Nook Player

A local music and video player that runs on your own device (built for Termux on Android) and is used in the browser at `http://localhost:3000`. Your library survives page refreshes and server restarts.

## Tech stack

| Layer | Technology | What it does |
|---|---|---|
| Interface | HTML, CSS, plain JavaScript (`index.html`) | Player screen, playlist, neumorphic light and dark themes. No framework or build step |
| Server | Node.js (`server.js`) | Serves the page, receives uploads, streams media, provides a JSON API. Built-in modules only, no `npm install` |
| Database | SQLite, through the `sqlite3` command | Stores track details and playlist order |
| Playback | `<audio>` and `<video>` elements | Plays the files |
| Visualizer | Web Audio API and SVG | Bars around the spinning disc (audio only) |
| Tags | jsmediatags 3.9.7 (from cdnjs) | Reads title, artist, album and embedded cover art |
| Fonts | Fraunces and Inter (Google Fonts) | Typography |

jsmediatags and the fonts load from the internet. Offline, the player still runs, but newly added songs get no tag information or embedded art.

## How music is stored

The audio is **not** stored inside the database. The files go in a folder, and the database records where each one is.

```
nook-player-fixed/
├── index.html        the player
├── server.js         the server
├── nook-player.db    track details and playlist (created automatically)
└── media/            copies of your songs, videos and covers (created automatically)
```

### What happens when you add a song

1. The browser reads the song's tags and looks for cover art: embedded art first, then (with **Add folder**) a matching image.
2. The file is uploaded to the server, which saves a copy in `media/` as `<time>-<random>-<original name>`. Very long names are shortened.
3. The cover, if found, is uploaded to `media/` the same way.
4. The title, artist, album and file paths are saved in the `tracks` table.
5. The song is added to `playlist_tracks`.

When the page loads, it asks the server for the playlist and rebuilds it from the database. This is why tracks stay after a refresh or a switch between mobile and desktop views.

Your original files are never changed. Because the player keeps its own copy, each song takes up space twice.

### Database tables

| Table | Columns | Purpose |
|---|---|---|
| `tracks` | `id`, `title`, `artist`, `album`, `file_path`, `cover_path` | One row per uploaded file |
| `playlists` | `id`, `name` | Currently one: "Nook Playlist" |
| `playlist_tracks` | `playlist_id`, `track_id`, `position` | Which tracks are in the playlist, in order |
| `player_state` | `id`, `current_track_id`, `position`, `volume`, `shuffle`, `repeat_mode` | Prepared for resuming playback; the page does not use it yet |

The light or dark theme choice is saved in the browser (`localStorage`), not in the database.

## Server API

| Method and path | Purpose |
|---|---|
| `GET /` | The player page |
| `GET /media/<file>` | Stream a file (supports seeking) |
| `POST /api/upload` | Save a file to `media/`; name sent in the `X-File-Name` header |
| `GET /api/tracks` | List all tracks |
| `POST /api/tracks` | Add or update a track |
| `PUT /api/tracks/<id>` | Edit a track (used when you change a cover) |
| `GET /api/playlist` | The playlist in order |
| `POST /api/playlist/tracks` | Add a track to the playlist |
| `DELETE /api/playlist/tracks/<id>` | Remove a track from the playlist |
| `PUT /api/playlist` | Save a new order (not used by the page yet) |
| `GET` / `PUT /api/player-state` | Read or save playback state (not used by the page yet) |

## Running it

```bash
pkg install nodejs sqlite
cd ~/projects/nook-player-fixed
node server.js
```

Stop the server with Ctrl+C.

## Backing up

Stop the server, then copy **both** `nook-player.db` and `media/`. One without the other is not a working library.

## Current limits

- Removing a track takes it off the playlist only. Its database row and file in `media/` remain, and adding it again saves another copy.
- Changing a cover leaves the old image in `media/`.
- The last song, playback position and volume are not remembered.
- There is no login, and the server accepts connections from the network. Anyone on the same Wi-Fi who knows your phone's address can play, add or remove tracks, so avoid running it on public Wi-Fi.


## GitHub Pages browser demo

The root `index.html` is the browser-only demo. It uses the visitor's file picker and IndexedDB/localStorage; it does not call the Node.js API. The full server-backed page is `player.html`, served by `server.js`, so the Node.js + SQLite3 installation remains separate.

See [requirements.md](./requirements.md) for installation requirements and commands.
