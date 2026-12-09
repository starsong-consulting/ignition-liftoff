// Encodes the frames from record.mjs into demo.mp4 (H.264), demo.webm (VP9), a poster and a WebVTT chapter track.
// Usage: node scripts/demo/encode.mjs [framesDir] [outDir]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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
execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-tune', 'stillimage', '-movflags', '+faststart', '-an', join(out, 'demo.mp4')], { stdio: 'inherit' });
execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-an', join(out, 'demo.webm')], { stdio: 'inherit' });

// By default the poster is the last moment before the window narrows: a room, its thread and two more panes.
const posterAt = Number(process.env.POSTER_AT ?? (chapters.find((c) => c.title === 'Narrow windows')?.at ?? 1) - 1);
execFileSync('ffmpeg', ['-y', '-ss', String(posterAt), '-i', join(out, 'demo.mp4'), '-frames:v', '1', '-q:v', '3', join(out, 'poster.jpg')], { stdio: 'inherit' });

const vttTime = (s) => new Date(s * 1000).toISOString().slice(11, 23);
const marks = chapters.map((c, i) => ({ ...c, until: chapters[i + 1]?.at ?? end - t0 }));
writeFileSync(join(out, 'chapters.vtt'), `WEBVTT\n\n${marks.map((c) => `${vttTime(c.at)} --> ${vttTime(c.until)}\n${c.title}`).join('\n\n')}\n`);
writeFileSync(join(out, 'chapters.json'), JSON.stringify(marks.map(({ at, title }) => ({ at: Math.round(at * 10) / 10, title }))));
console.log(marks.map((c) => `${c.at.toFixed(1)} ${c.title}`).join('\n'));
