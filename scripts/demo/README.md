# Demo media

Scripts for the README screenshots and the demo video on the website (`site/`). They drive a local Rocket.Chat server with fictional users and rooms through Playwright.

## Stack

- A Rocket.Chat 8.9 server on http://localhost:3100, with an admin `panesadmin` / `panes-local-test`.
- `seed.mjs` creates the users (mira, jonas, lena, sam, ada) and the channels #launch-control, #ground-ops, #telemetry and #design-review, with messages and threads.
- The web client, either the Vite dev server of the Rocket.Chat fork on http://localhost:3000, or a built client served by `serve-web-ui.mjs`:

  ```sh
  node scripts/demo/serve-web-ui.mjs path/to/web-ui 3200 http://localhost:3100
  ```

  A release's client is in its AppImage: `./ignition-liftoff-*.AppImage --appimage-extract 'resources/web-ui/*'`.

Playwright comes from the Rocket.Chat checkout (`RC_REPO`, default `../Rocket.Chat`); `CHROME` points at the Chromium binary.

## Screenshots

`shots.mjs` writes the images in `docs/images/` from the client at `WEB` (default http://localhost:3200).

## Video

```sh
WEB=http://localhost:3200 node scripts/demo/record.mjs /tmp/il-demo
node scripts/demo/encode.mjs /tmp/il-demo /tmp/il-demo/out
cp /tmp/il-demo/out/{demo.mp4,poster.jpg,chapters.vtt,chapters.json} site/media/
```

`record.mjs` captures JPEG frames over the DevTools screencast, with a drawn cursor, a chip that follows drags, and captions. `encode.mjs` turns them into an H.264 MP4 with AAC audio at 112 kbps (and a VP9 WebM with Opus), a poster and the chapter files. It puts title plates from `plates.mjs` before and after the demo (2.75 and 3 seconds, with 0.5-second crossfades) and shifts the chapter times by the intro. `POSTER_AT=<seconds>` picks another poster frame. It needs Python 3 with NumPy and SciPy for the music.

## Music

`music.py` synthesizes the soundtrack from sine oscillators: pads over a D major progression at 66 bpm, a soft bass, a sparse FM bell arpeggio and a noise-based reverb. It uses no samples or third-party material, so the soundtrack is original work, covered by this repository's MIT license, and needs no credit. `encode.mjs` makes it as long as the video, fades it in over 2 seconds and out over 3, and normalizes it to -18 LUFS (true peak -2 dBTP) with two `loudnorm` passes.
