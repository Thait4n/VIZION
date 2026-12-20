import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataSource = await readFile(path.join(root, 'assets', 'js', 'data.js'), 'utf8');
const sandbox = {};
vm.runInNewContext(`${dataSource}\nglobalThis.EP_DATA = EP_DATA;`, sandbox);

const tracks = Object.values(sandbox.EP_DATA).flatMap(ep => ep.tracks);
const peaksDirectory = path.join(root, 'assets', 'peaks');
const sampleRate = 8000;
const peakCount = 256;
await mkdir(peaksDirectory, { recursive: true });

for (const track of tracks) {
    const audioPath = path.resolve(root, track.audioUrl);
    const result = spawnSync('ffmpeg', [
        '-nostdin',
        '-v', 'error',
        '-i', audioPath,
        '-map', '0:a:0',
        '-ac', '1',
        '-ar', String(sampleRate),
        '-f', 'f32le',
        'pipe:1'
    ], { maxBuffer: 128 * 1024 * 1024 });

    if (result.error) throw result.error;
    if (result.status !== 0) {
        throw new Error(`ffmpeg failed for ${track.audioUrl}: ${result.stderr.toString().trim()}`);
    }
    if (result.stdout.length < 4 || result.stdout.length % 4 !== 0) {
        throw new Error(`ffmpeg returned invalid audio samples for ${track.audioUrl}.`);
    }

    const sampleTotal = result.stdout.length / 4;
    const peaks = [];
    for (let peakIndex = 0; peakIndex < peakCount; peakIndex++) {
        const start = Math.floor(peakIndex * sampleTotal / peakCount);
        const end = Math.max(start + 1, Math.floor((peakIndex + 1) * sampleTotal / peakCount));
        let peak = 0;
        for (let sampleIndex = start; sampleIndex < end; sampleIndex++) {
            peak = Math.max(peak, Math.abs(result.stdout.readFloatLE(sampleIndex * 4)));
        }
        peaks.push(peak);
    }

    const maxPeak = Math.max(...peaks, 0);
    const normalizedPeaks = peaks.map(peak => Number((maxPeak ? peak / maxPeak : 0).toFixed(4)));
    const output = {
        duration: Number((sampleTotal / sampleRate).toFixed(3)),
        peaks: normalizedPeaks
    };
    await writeFile(
        path.join(peaksDirectory, `${track.id}.json`),
        `${JSON.stringify(output)}\n`,
        'utf8'
    );
    console.log(`Generated ${track.id}.json (${output.duration}s, ${peakCount} peaks)`);
}
