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

`record.mjs` captures JPEG frames over the DevTools screencast, with a drawn cursor, a chip that follows drags, and captions. `encode.mjs` turns them into an H.264 MP4 with AAC audio at 112 kbps (and a VP9 WebM with Opus) from `soundtrack.opus`, a poster and the chapter files. It puts title plates from `plates.mjs` before and after the demo (2.75 and 3 seconds, with 0.5-second crossfades) and shifts the chapter times by the intro. `POSTER_AT=<seconds>` picks another poster frame.

## Music

`soundtrack.opus` is "Ignition Liftoff (Theme)" by Sternwerk, credited that way in the site footer. It is an original electro house track, all synthesized without samples. It is timed to this cut: every chapter change lands on a downbeat, the Arranging section hits each layout switch, and a final chord rings through the outro plate. Re-recording the demo with different timing needs a new track. `encode.mjs` trims it to the video, fades out the last half second and normalizes it to -18 LUFS (true peak -2 dBTP) with two `loudnorm` passes.
