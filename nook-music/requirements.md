# Nook Player — requirements and installation

Nook Player can run as a local Node.js application or as a browser-only GitHub Pages demo. These modes use separate storage.

## 1. Local player — Termux on Android

### Requirements

- Android with [Termux](https://termux.dev).
- Node.js 20 or newer recommended.
- SQLite command-line program (`sqlite3`).
- Termux shared-storage permission to browse music in Android shared storage.
- A modern browser to open the player.

No npm packages are required. The server uses Node.js built-in modules and runs the `sqlite3` executable directly.

### Install dependencies

```sh
pkg update
pkg install nodejs sqlite git
termux-setup-storage
```

Approve the Android storage permission prompt.

### Get the project

Clone the repository if it is not already on the device:

```sh
cd ~
git clone https://github.com/wilsongitonga600-dev/NOOK-BRAND.git
```

### Start the local player

```sh
cd ~/NOOK-BRAND/nook-music
node server.js
```

Open this address in the phone's browser:

```text
http://127.0.0.1:3000
```

Stop the server with `Ctrl+C`.

### Choose the music directory

The default music root is:

```text
$HOME/storage/shared
```

To restrict browsing to the Music folder:

```sh
MUSIC_ROOT="$HOME/storage/shared/Music" node server.js
```

The server binds to `127.0.0.1` by default. It has no login; do not expose it to an untrusted network.

## 2. GitHub Pages browser demo

Open:

[https://wilsongitonga600-dev.github.io/NOOK-BRAND/nook-music/](https://wilsongitonga600-dev.github.io/NOOK-BRAND/nook-music/)

The demo runs in the browser without Node.js, SQLite, npm or a local server. Choose individual audio/video files or a folder using the browser's file picker. The browser cannot silently scan phone storage; the visitor must select the files and grant access.

The demo stores selected media and playlist information in IndexedDB and the theme preference in localStorage. This data belongs to that browser profile and is separate from the local player's SQLite database.

## Dependencies

| Dependency | Required for | Installation or source |
|---|---|---|
| Node.js 20+ | Local HTTP server | `pkg install nodejs` |
| SQLite CLI | Local database | `pkg install sqlite` |
| Termux shared-storage permission | Accessing shared phone files | `termux-setup-storage` |
| Git | Cloning the project | `pkg install git` |
| jsmediatags 3.9.7 | Optional audio tag and embedded cover reading | Loaded from CDN |
| Fraunces and Inter fonts | Typography | Loaded from Google Fonts |

The local server does not need `npm install`. Internet access is used for the remote tag-reader script and fonts; core playback and local file access are handled by the app and server.

## Local data and backups

The local server creates these beside `server.js`:

- `nook-player.db` — track metadata and playlist records.
- `media/` — uploaded media such as extracted cover images.

The local player references music at its original file paths. Stop the server and back up `nook-player.db` and `media/` together. Do not commit personal databases or media files to Git.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Music folder not found` | Run `termux-setup-storage` and check the `MUSIC_ROOT` path |
| `Database initialization failed` | Install the SQLite CLI with `pkg install sqlite` |
| `Port 3000 is already in use` | Stop the other server with `Ctrl+C` |
| Local page cannot load saved tracks | Confirm `node server.js` is running and the database can be opened |
| GitHub Pages demo cannot retain its playlist | Use a current browser and allow site storage/IndexedDB |
