// Encodes the frames from record.mjs into demo.mp4 (H.264, AAC) and demo.webm (VP9, Opus) with the soundtrack
// in soundtrack.opus, plus a poster and a WebVTT chapter track.
// Usage: node scripts/demo/encode.mjs [framesDir] [outDir]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2] ?? '/tmp/il-demo';
const out = process.argv[3] ?? join(dir, 'out');
execFileSync('mkdir', ['-p', out]);
const { width, height, frames, chapters, t0 } = JSON.parse(readFileSync(join(dir, 'frames.json'), 'utf8'));
const INTRO = 2.75;
const OUTRO = 3;
const FADE = 0.5;
const shift = INTRO - FADE;

// Fit each take to the original soundtrack, including the final chord under the outro.
const beats = [3.050, 8.267, 14.322, 23.700, 32.338, 36.625, 52.875];
if (chapters.length !== beats.length) throw new Error('Every chapter needs a music cue');
const duration = 64.302;
const demoLength = duration - shift - OUTRO + FADE;
const source = [frames[0].t, ...chapters.map(({ at }) => t0 + at), frames.at(-1).t];
const cuts = [0, ...beats.map((beat) => beat - shift), demoLength - 0.8];
for (const frame of frames) {
	const i = source.findIndex((time, index) => index > 0 && frame.t <= time);
	const fraction = (frame.t - source[i - 1]) / (source[i] - source[i - 1]);
	frame.t = cuts[i - 1] + fraction * (cuts[i] - cuts[i - 1]);
}
const end = demoLength;

// The screencast sends a frame only when the page changes, so each frame lasts until the next one.
const list = frames.flatMap((frame, i) => [`file '${join(dir, frame.file)}'`, `duration ${((frames[i + 1]?.t ?? end) - frame.t).toFixed(4)}`]);
list.push(`file '${join(dir, frames.at(-1).file)}'`);
writeFileSync(join(dir, 'concat.txt'), `${list.join('\n')}\n`);

// The demo sits between two title plates and crossfades into and out of them.
const here = dirname(fileURLToPath(import.meta.url));
execFileSync('node', [join(here, 'plates.mjs'), dir], { stdio: 'inherit' });

// Frames from a narrowed window are smaller; they sit on the left of a dark backdrop.
const same = 'fps=30,format=yuv420p,setsar=1,settb=AVTB';
const graph = [
	`[0:v]${same}[intro]`,
	`[1:v]scale=w='min(iw,${width})':h=-2,pad=${width}:${height}:0:(oh-ih)/2:color=0x141a42,${same}[demo]`,
	`[2:v]${same}[outro]`,
	`[intro][demo]xfade=transition=fade:duration=${FADE}:offset=${shift}[a]`,
	`[a][outro]xfade=transition=fade:duration=${FADE}:offset=${(shift + demoLength - FADE).toFixed(3)}[v]`,
].join(';');
const inputs = ['-y', '-loop', '1', '-t', String(INTRO), '-i', join(dir, 'intro.png'), '-f', 'concat', '-safe', '0', '-i', join(dir, 'concat.txt'), '-loop', '1', '-t', String(OUTRO), '-i', join(dir, 'outro.png'), '-filter_complex', graph, '-map', '[v]', '-an'];
execFileSync('ffmpeg', [...inputs, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-profile:v', 'high', join(dir, 'video.mp4')], { stdio: 'inherit' });
if (process.env.WEBM) execFileSync('ffmpeg', [...inputs, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '38', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', join(dir, 'video.webm')], { stdio: 'inherit' });

// The soundtrack starts with the intro plate and rings through the outro; only the cut at the end gets a short fade.
execFileSync('ffmpeg', ['-y', '-i', join(here, 'soundtrack.opus'), '-t', duration.toFixed(3), '-ar', '48000', join(dir, 'music.wav')], { stdio: 'inherit' });
const fades = `afade=t=out:st=${(duration - 0.5).toFixed(2)}:d=0.5`;
const loudness = 'loudnorm=I=-18:TP=-2:LRA=7';
const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', join(dir, 'music.wav'), '-af', `${fades},${loudness}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
const m = JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
const audio = `${fades},${loudness}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
const mux = (video, codec, file) =>
	execFileSync('ffmpeg', ['-y', '-i', join(dir, video), '-i', join(dir, 'music.wav'), '-map', '0:v', '-map', '1:a', '-af', audio, '-c:v', 'copy', ...codec, '-shortest', '-movflags', '+faststart', join(out, file)], { stdio: 'inherit' });
mux('video.mp4', ['-c:a', 'aac', '-b:a', '112k'], 'demo.mp4');
if (process.env.WEBM) mux('video.webm', ['-c:a', 'libopus', '-b:a', '96k'], 'demo.webm');

const shifted = chapters.map((c, i) => ({ ...c, at: beats[i] }));
const posterAt = Number(process.env.POSTER_AT ?? beats.at(-1) - 1);
execFileSync('ffmpeg', ['-y', '-ss', String(posterAt), '-i', join(out, 'demo.mp4'), '-frames:v', '1', '-q:v', '3', '-update', '1', join(out, 'poster.jpg')], { stdio: 'inherit' });

const vttTime = (s) => new Date(s * 1000).toISOString().slice(11, 23);
const marks = shifted.map((c, i) => ({ ...c, until: shifted[i + 1]?.at ?? duration }));
writeFileSync(join(out, 'chapters.vtt'), `WEBVTT\n\n${marks.map((c) => `${vttTime(c.at)} --> ${vttTime(c.until)}\n${c.title}`).join('\n\n')}\n`);
writeFileSync(join(out, 'chapters.json'), JSON.stringify(marks.map(({ at, title }) => ({ at: Math.round(at * 10) / 10, title }))));
console.log(marks.map((c) => `${c.at.toFixed(1)} ${c.title}`).join('\n'));
