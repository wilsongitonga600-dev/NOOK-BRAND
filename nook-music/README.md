# Nook Player

A lightweight local music and video player that runs on your own phone and opens in the browser. It plays songs straight from phone storage and remembers your playlist after refreshes and restarts. It has a spinning disc with cover art, an audio visualizer, artist grouping, and light and dark modes.

Built with HTML, CSS, JavaScript, Node.js and SQLite. See [`doc.md`](doc.md) for how it works.

## Design: CSS and neumorphism

The interface uses **neumorphism** (soft UI): elements share the background colour and get their shape from two shadows, a dark one on one side and a light one on the other, so they look pressed out of or into the surface.

| Style | Class | Used for |
|---|---|---|
| Raised | `.neu-out` | The main app frame |
| Sunken | `.neu-in` | Panels and the progress bar |
| Button | `.neu-btn` | Raised, then sinks when pressed |

```css
.neu-out{
  background: var(--bg);
  box-shadow: 8px 8px 16px var(--bg-lo), -8px -8px 16px var(--bg-hi);
}
.neu-in{
  background: var(--bg);
  box-shadow: inset 5px 5px 10px var(--bg-lo), inset -5px -5px 10px var(--bg-hi);
}
```

Colours are CSS variables, so dark mode only has to swap their values:

| Variable | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#e8e6e1` | `#2b2a28` | Surface |
| `--bg-hi` | `#ffffff` | `#373633` | Light shadow |
| `--bg-lo` | `#c9c6bd` | `#1c1b1a` | Dark shadow |
| `--ink` | `#3d3934` | `#ebe7df` | Text |
| `--accent` | `#d97a52` | `#d97a52` | Terracotta highlight |

- **Fonts:** Fraunces for the brand and song title, Inter for everything else.
- **Layout:** one stacked column below 880px wide, two columns (playlist and now playing) from 880px up.
- **Corners:** 12px, 18px and 28px radii.

## Screenshots

The gallery shows Nook Player running on Android: the now-playing screen in both themes, the playlist, folder browsing, and the SQLite-backed track records.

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

## Requirements

- Android with [Termux](https://termux.dev) (or another system with Node.js)
- Node.js 18 or newer
- SQLite command line tool (`sqlite3`) 3.33 or newer
- A modern browser such as Brave or Chrome
- Internet for the web fonts and the tag reader (playback works offline)

No `npm install` is needed.

## Installation (Termux)

1. Install the tools:

   ```bash
   pkg update
   pkg install nodejs sqlite unzip
   ```

2. Allow access to phone storage, and accept the Android prompt:

   ```bash
   termux-setup-storage
   ```

3. Unpack the player from your Download folder:

   ```bash
   unzip ~/storage/shared/Download/nook-update.zip -d ~/projects
   ```

4. Start the server:

   ```bash
   cd ~/projects/nook-player-fixed
   node server.js
   ```

5. Open <http://localhost:3000> and tap **+ Add files** or **+ Add folder**.

Stop the server with Ctrl+C.

### Options

| Setting | Default | Example |
|---|---|---|
| `MUSIC_ROOT`: folder the player may read | `~/storage/shared` | `MUSIC_ROOT=~/storage/shared/Download node server.js` |
| `HOST`: who can connect | `127.0.0.1` (this device only) | `HOST=0.0.0.0 node server.js` |

There is no login, so only use `HOST=0.0.0.0` on a network you trust.

On a computer, set `MUSIC_ROOT` to your music folder, since `~/storage/shared` exists only in Termux.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Music folder not found` | Run `termux-setup-storage` |
| `Database initialization failed` | Run `pkg install sqlite` |
| `Port 3000 is already in use` | Stop the other server with Ctrl+C |
| A song will not play | Check it was not moved or deleted, then add it again |
