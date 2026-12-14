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

`shots.mjs [outputDir]` writes the guide images from the client at `WEB` (default http://localhost:3200). The default output directory is `docs/images/`. Run it separately from the recording because both change the demo account's theme and unread state.

## Video

```sh
WEB=http://localhost:3200 node scripts/demo/record.mjs /tmp/il-demo
node scripts/demo/encode.mjs /tmp/il-demo /tmp/il-demo/out
cp /tmp/il-demo/out/{demo.mp4,chapters.vtt,chapters.json} site/media/
convert docs/images/panes.png -resize 1440x810 -sampling-factor 4:4:4 -quality 94 site/media/poster.jpg
```

`record.mjs` captures JPEG frames over the DevTools screencast, with a drawn cursor, a chip that follows drags, and captions. `encode.mjs` turns them into an H.264 MP4 with AAC audio at 112 kbps (set `WEBM=1` to also render VP9 with Opus) from `soundtrack.opus`, a poster and the chapter files. It puts title plates from `plates.mjs` before and after the demo (2.75 and 3 seconds, with 0.5-second crossfades) and fits each of the seven recorded chapters to its cue in the music. The website uses the clean guide screenshot as its poster. To use a video frame instead, set `POSTER_AT=<seconds>` and copy the generated `poster.jpg`.

## Music

`soundtrack.opus` is "Ignition Liftoff (Theme)" by Sternwerk, credited that way in the site footer. It is an original electro house track, all synthesized without samples. It is timed to this cut: every chapter change lands on a downbeat, the Arranging section hits each layout switch, and a final chord rings through the outro plate. Keep the seven chapter cues in `encode.mjs` when changing the footage. The last chapter shows the collapsed sidebar and unread rooms. `encode.mjs` trims it to the video, fades out the last half second and normalizes it to -18 LUFS (true peak -2 dBTP) with two `loudnorm` passes.
