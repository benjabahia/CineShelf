// Transcreve áudios com o mesmo motor do app (whisper.cpp) e identifica o título.
// Uso: npm run bench:speech -- <modelo.bin> <pasta com .wav de 16 kHz>
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { identify } from '../src/core/identify/identify';
import { cleanTranscript, SPEECH_OPTIONS } from '../src/core/identify/transcript';
import { mockPopular, mockTmdb } from '../tests/catalog';

interface Row {
  file: string;
  result?: string;
  language?: string;
  seconds?: number;
  error?: string;
}

const [model, folder] = process.argv.slice(2);
if (!model || !folder) throw new Error('Informe o modelo e a pasta.');
const raw = execFileSync(process.execPath, ['scripts/transcribe.mjs', model, folder, JSON.stringify(SPEECH_OPTIONS)], {
  encoding: 'utf8',
  env: { ...process.env, NODE_OPTIONS: '' },
  stdio: ['ignore', 'pipe', 'ignore'],
});
const rows = JSON.parse(raw.split('\n@@')[1]!) as Row[];
const tmdb = mockTmdb();
const popular = await mockPopular(tmdb);
console.log(`\n== ${basename(model)}`);
for (const r of rows) {
  if (r.error || r.result === undefined) {
    console.log(`${r.file.padEnd(14)} recusado: ${r.error}`);
    continue;
  }
  const text = cleanTranscript(r.result);
  const found = await identify([{ kind: 'speech', text }], tmdb, { popular });
  const titles = found.matches.filter((m) => !m.incidental).slice(0, 4).map((m) => `${m.title.title} ${m.confidence.toFixed(2)}`);
  console.log(`${r.file.padEnd(14)} ${r.seconds!.toFixed(1)}s ${r.language}  ${found.kind.padEnd(6)} ${titles.join(' | ') || '-'}\n   "${text}"${text === r.result.trim() ? '' : `  (bruto: "${r.result.trim()}")`}`);
}
