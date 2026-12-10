// Encodes the frames from record.mjs into demo.mp4 (H.264, AAC) and demo.webm (VP9, Opus) with the music from
// music.py, plus a poster and a WebVTT chapter track.
// Usage: node scripts/demo/encode.mjs [framesDir] [outDir]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2] ?? '/tmp/il-demo';
const out = process.argv[3] ?? join(dir, 'out');
execFileSync('mkdir', ['-p', out]);
const { width, height, frames, chapters } = JSON.parse(readFileSync(join(dir, 'frames.json'), 'utf8'));
const t0 = frames[0].t;
const end = frames.at(-1).t + 1.5;

// The screencast sends a frame only when the page changes, so each frame lasts until the next one.
const list = frames.flatMap((frame, i) => [`file '${join(dir, frame.file)}'`, `duration ${((frames[i + 1]?.t ?? end) - frame.t).toFixed(4)}`]);
list.push(`file '${join(dir, frames.at(-1).file)}'`);
writeFileSync(join(dir, 'concat.txt'), `${list.join('\n')}\n`);

// Frames from a narrowed window are smaller; they sit on the left of a dark backdrop.
const filter = `scale=w='min(iw,${width})':h=-2,pad=${width}:${height}:0:(oh-ih)/2:color=0x141a42,fps=30,format=yuv420p`;
const input = ['-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'concat.txt'), '-vf', filter];
execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-tune', 'stillimage', '-an', join(dir, 'video.mp4')], { stdio: 'inherit' });
execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-an', join(dir, 'video.webm')], { stdio: 'inherit' });

// Music as long as the video, faded in and out, normalized to -18 LUFS in two passes.
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(dir, 'video.mp4')]).toString());
execFileSync('python3', ['-I', join(dirname(fileURLToPath(import.meta.url)), 'music.py'), String(duration), join(dir, 'music.wav')], { stdio: 'inherit' });
const fades = `afade=t=in:d=2,afade=t=out:st=${(duration - 3).toFixed(2)}:d=3`;
const loudness = 'loudnorm=I=-18:TP=-2:LRA=7';
const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', join(dir, 'music.wav'), '-af', `${fades},${loudness}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
const m = JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
const audio = `${fades},${loudness}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
const mux = (video, codec, file) =>
	execFileSync('ffmpeg', ['-y', '-i', join(dir, video), '-i', join(dir, 'music.wav'), '-map', '0:v', '-map', '1:a', '-af', audio, '-c:v', 'copy', ...codec, '-shortest', '-movflags', '+faststart', join(out, file)], { stdio: 'inherit' });
mux('video.mp4', ['-c:a', 'aac', '-b:a', '112k'], 'demo.mp4');
mux('video.webm', ['-c:a', 'libopus', '-b:a', '96k'], 'demo.webm');

// By default the poster is the last moment before the window narrows: a room, its thread and two more panes.
const posterAt = Number(process.env.POSTER_AT ?? (chapters.find((c) => c.title === 'Narrow windows')?.at ?? 1) - 1);
execFileSync('ffmpeg', ['-y', '-ss', String(posterAt), '-i', join(out, 'demo.mp4'), '-frames:v', '1', '-q:v', '3', join(out, 'poster.jpg')], { stdio: 'inherit' });

const vttTime = (s) => new Date(s * 1000).toISOString().slice(11, 23);
const marks = chapters.map((c, i) => ({ ...c, until: chapters[i + 1]?.at ?? end - t0 }));
writeFileSync(join(out, 'chapters.vtt'), `WEBVTT\n\n${marks.map((c) => `${vttTime(c.at)} --> ${vttTime(c.until)}\n${c.title}`).join('\n\n')}\n`);
writeFileSync(join(out, 'chapters.json'), JSON.stringify(marks.map(({ at, title }) => ({ at: Math.round(at * 10) / 10, title }))));
console.log(marks.map((c) => `${c.at.toFixed(1)} ${c.title}`).join('\n'));
