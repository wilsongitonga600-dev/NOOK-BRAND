# Nook Player

A lightweight music and video player with two ways to run:

- **Local player:** runs on your Android phone (or another Node.js system). The Node.js server browses your music folder and stores the library and playlist in SQLite.
- **GitHub Pages demo:** runs entirely in the browser. Select audio or video files from the device and keep the demo playlist in that browser's IndexedDB.

The interface includes a spinning record with cover art, an audio visualizer, artist grouping, search, and light and dark themes.

Built with HTML, CSS, vanilla JavaScript, Node.js and SQLite. No npm packages or build step are required. See [doc.md](doc.md) for the architecture and API.

## Screenshots

The gallery shows Nook Player on Android: the now-playing screen in both themes, the playlist, folder browser, and SQLite track records.

<table>
  <tr>
    <td align="center">
      <img src="screenshots/Screenshot_20261209-034432.png" alt="Nook Player now-playing screen in dark neumorphic theme" width="320">
      <br><sub>Now playing — dark theme</sub>
    </td>
    <td align="center">
      <img src="screenshots/Screenshot_20261209-035828.png" alt="Nook Player now-playing screen in light neumorphic theme" width="320">
      <br><sub>Now playing — light theme</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="screenshots/Screenshot_20261209-034604.png" alt="Nook Player playlist showing locally added music tracks" width="320">
      <br><sub>Playlist — locally added tracks</sub>
    </td>
    <td align="center">
      <img src="screenshots/Screenshot_20261209-034625.png" alt="Nook Player folder browser showing audio files on phone storage" width="320">
      <br><sub>Folder browser — phone storage</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="screenshots/Screenshot_20261209-035056.png" alt="SQLite command-line view of Nook Player track records and file paths" width="640">
      <br><sub>SQLite — track records and stored file paths</sub>
    </td>
  </tr>
</table>

## How the two modes work

| Mode | Entry point | Storage |
|---|---|---|
| Local player | `node server.js` → `http://127.0.0.1:3000` | SQLite database and files/paths managed by the local server |
| GitHub Pages demo | [Open the demo](https://wilsongitonga600-dev.github.io/NOOK-BRAND/nook-music/) | IndexedDB for the selected media and playlist; localStorage for the theme |

The active `index.html` detects the GitHub Pages URL and switches to browser-demo mode there. When served locally by `server.js`, it uses the Node.js API and SQLite instead. GitHub Pages cannot run the Node.js backend.

## Design

The interface uses **neumorphism** (soft UI): elements share the background colour and get their shape from paired light and dark shadows.

| Style | Class | Used for |
|---|---|---|
| Raised | `.neu-out` | Main app frame |
| Sunken | `.neu-in` | Panels and progress bar |
| Button | `.neu-btn` | Interactive raised buttons |

Colours are CSS variables, allowing the light and dark themes to share the same components. Fraunces is used for the brand and song title; Inter is used for the rest of the interface.

## Requirements

For the local player:

- Android with [Termux](https://termux.dev), or another system that can run Node.js
- Node.js 20 or newer recommended
- SQLite command-line program (`sqlite3`)
- Shared-storage permission on Android if browsing files in shared storage
- A modern browser

No `npm install` is required. Google Fonts and jsmediatags are loaded from CDNs; tag reading and remote fonts need an internet connection.

## Installation — Termux

1. Install the required tools:

   ```sh
   pkg update
   pkg install git nodejs sqlite
   ```

2. Allow Termux to access shared phone storage:

   ```sh
   termux-setup-storage
   ```

   Approve the Android permission prompt.

3. Clone the repository (skip this if you already have it):

   ```sh
   cd ~
   git clone https://github.com/wilsongitonga600-dev/NOOK-BRAND.git
   ```

4. Start the local player:

   ```sh
   cd ~/NOOK-BRAND/nook-music
   node server.js
   ```

5. Open **http://127.0.0.1:3000** in the phone's browser. Use **Add files** or **Add folder** to choose music.

Stop the server with `Ctrl+C`.

### Choose a music folder

By default, the server can browse under:

```text
$HOME/storage/shared
```

To use only the Music folder:

```sh
MUSIC_ROOT="$HOME/storage/shared/Music" node server.js
```

The server binds to `127.0.0.1` by default. It has no login. Do not set `HOST=0.0.0.0` on an untrusted network.

## Local data and backups

The local server creates `nook-player.db` and a `media/` directory beside `server.js`. The database stores track metadata, file paths and playlist order. Music selected from the phone is referenced by path; uploaded cover images can be stored in `media/`.

To back up the local library, stop the server and copy **both** `nook-player.db` and `media/`. Keep personal databases and media out of Git commits; the project ignore rules exclude these local data files.

The GitHub Pages demo is separate: its playlist is stored in the current browser profile and is not shared with the local SQLite database.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Music folder not found` | Run `termux-setup-storage` and check that the selected `MUSIC_ROOT` exists |
| `Database initialization failed` | Install the SQLite CLI with `pkg install sqlite` |
| `Port 3000 is already in use` | Stop the other Nook server with `Ctrl+C` |
| Saved tracks do not appear | Check that the original files still exist and that the server can access their folder |
| GitHub Pages demo cannot save its playlist | Use a current browser and allow site storage/IndexedDB |
