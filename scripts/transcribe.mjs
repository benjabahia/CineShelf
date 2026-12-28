// Auxiliar de speech-bench.mts, em processo próprio: o tsx não carrega este módulo nativo.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { initWhisper } from '@fugood/whisper.node';

const [model, folder, options] = process.argv.slice(2);
const context = await initWhisper({ filePath: model, useGpu: false });
const out = [];
for (const file of readdirSync(folder).filter((f) => f.endsWith('.wav'))) {
  const start = performance.now();
  try {
    const { result, language } = await context.transcribeFile(join(folder, file), JSON.parse(options)).promise;
    out.push({ file, result, language, seconds: (performance.now() - start) / 1000 });
  } catch (error) {
    out.push({ file, error: error.message });
  }
}
await context.release();
console.log(`\n@@${JSON.stringify(out)}`);
