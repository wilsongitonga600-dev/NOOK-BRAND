# Nook Player — requirements and installation

Nook Player has two separate ways to run:

1. **GitHub Pages demo:** browser-only. No Node.js, SQLite3, npm, or server installation.
2. **Full local player:** Node.js server plus the SQLite3 command-line program. This uses `player.html`, `server.js`, the local media directory, and `nook-player.db`.

## Full local installation (Termux on Android)

### Requirements

- Android with Termux.
- Node.js available in Termux (Node.js 20 or newer recommended).
- SQLite3 command-line program.
- Shared-storage permission if you want to browse music under Android shared storage.
- Internet access is only needed for remote fonts and optional media-tag support; the core player itself does not require npm packages.

### Install system dependencies

```sh
pkg update
pkg install nodejs sqlite
termux-setup-storage
```

Approve Android's storage permission prompt when it appears.

### Start Nook Player

From the directory containing `server.js` and `player.html`:

```sh
node server.js
```

Then open this address in the phone's browser:

```
http://127.0.0.1:3000
```

Stop the server with `Ctrl+C`.

### Optional music directory

By default, the server looks in:

```
$HOME/storage/shared
```

To use a different directory, set `MUSIC_ROOT` before starting the server:

```sh
MUSIC_ROOT="$HOME/storage/shared/Music" node server.js
```

The server binds to `127.0.0.1` by default. Do not expose it to an untrusted network: this version does not provide user authentication.

## Dependencies

There are **no npm packages to install**. The server uses Node.js built-in modules and invokes the `sqlite3` executable directly.

| Dependency | Required for | Installation |
|---|---|---|
| Node.js 20+ | Local HTTP server | `pkg install nodejs` |
| SQLite3 CLI | Persistent track and playlist database | `pkg install sqlite` |
| Termux shared-storage permission | Accessing shared phone files | `termux-setup-storage` |
| jsmediatags (CDN) | Optional audio tag and embedded cover reading | Loaded by the page when online |
| Fraunces / Inter fonts (Google Fonts) | Typography | Loaded by the page when online |

## GitHub Pages demo

Open:

```
https://wilsongitonga600-dev.github.io/NOOK-BRAND/nook-music/
```

The demo uses the browser's file picker. Choose individual audio/video files or select a folder where the browser supports folder selection. Playback happens locally in the browser. Playlist files and cover images are saved in that browser's IndexedDB; theme preference is saved in localStorage.

The browser sandbox does not allow the page to scan the phone's storage silently. The visitor must select files/folders and grant access. Browser storage is local to that browser/profile and may be cleared by the user or browser.

## Database and media backup

For the full local player, stop the server and back up both:

- `nook-player.db`
- `media/`

The original music files are not modified.
