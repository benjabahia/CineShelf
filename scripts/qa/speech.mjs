// Transcreve os Reels de teste com o motor do app (whisper.cpp), na placa de vídeo.
// Uso: node scripts/qa/speech.mjs <base|small> <etiqueta> '<opções JSON>' [lista.txt] [parte] [partes]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { initWhisper } from '@fugood/whisper.node';

const [model, tag, options, list, part = '0', parts = '1'] = process.argv.slice(2);
const folder = 'qa-local/reels/';
const only = list && list !== '-' ? new Set(readFileSync(list, 'utf8').split(/\s+/)) : null;
const files = readdirSync(folder).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)).filter((c) => !only || only.has(c));
const mine = files.filter((_, i) => i % Number(parts) === Number(part)).filter((c) => !existsSync(`${folder}${c}.${tag}.json`));
const context = await initWhisper({ filePath: `qa-local/models/ggml-${model}-q5_1.bin`, useGpu: true }, 'vulkan');
for (const code of mine) {
  const start = performance.now();
  try {
    const { result, language } = await context.transcribeFile(`${folder}${code}.wav`, JSON.parse(options)).promise;
    writeFileSync(`${folder}${code}.${tag}.json`, JSON.stringify({ text: result, language, seconds: +((performance.now() - start) / 1000).toFixed(1) }));
  } catch (error) {
    console.log(code, 'erro', error.message);
  }
}
await context.release();
console.log(tag, 'parte', part, mine.length);
