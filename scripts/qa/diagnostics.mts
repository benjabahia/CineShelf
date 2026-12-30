// Refaz a análise dos diagnósticos exportados do celular e diz se cada erro foi corrigido, continua ou voltou.
// Uso: coloque os .json em qa-local/diagnosticos e rode npm run qa:diagnosticos. A resposta certa vem da correção
// feita no app, ou de "certo": "movie:123" escrito à mão no arquivo. Nada disso vai para o Git.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Source } from '../../src/core/identify/clues';
import { identify, type Catalog } from '../../src/core/identify/identify';
import { ALGORITHM, type Diagnostic } from '../../src/core/identify/trace';
import { normalize } from '../../src/core/text';
import { TmdbClient } from '../../src/core/tmdb/client';
import { localTmdb } from './local-tmdb';

const folder = 'qa-local/diagnosticos';
mkdirSync(folder, { recursive: true });
const files = readdirSync(folder).filter((f) => f.endsWith('.json') && f !== 'historico.json');
if (!files.length) {
  console.log(`Nenhum diagnóstico em ${folder}.`);
  process.exit();
}
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const token = process.env.TMDB_TOKEN ?? process.env.EXPO_PUBLIC_TMDB_TOKEN;
const local = token ? null : localTmdb();
const catalog: Catalog = local ?? new TmdbClient({ credential: () => token! });
console.log(token ? 'TMDB real' : 'catálogo local (sem chave em .env.local)');

const log = `${folder}/historico.json`;
const past = (existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : {}) as Record<string, Record<string, boolean>>;
for (const file of files) {
  const d = JSON.parse(readFileSync(`${folder}/${file}`, 'utf8')) as Diagnostic & { certo?: string };
  if (d.app !== 'cineshelf-diagnostico') continue;
  const sources = ([['text', d.reel.caption], ['ocr', d.reel.screen], ['speech', d.reel.speech]] as const).flatMap(([kind, text]): Source[] => (text ? [{ kind, text }] : []));
  const found = await identify(sources, catalog, { popular: local?.popular ?? [] });
  const first = found.matches.find((m) => !m.incidental);
  const answer = d.certo ?? d.correction?.right ?? d.decision.savedKeys[0];
  const ok = !!first && !!answer && (first.title.key === answer || normalize(first.title.title) === normalize(answer));
  const runs = (past[file] ??= {});
  const before = Object.entries(runs).filter(([v]) => v !== ALGORITHM).map(([, right]) => right);
  const state = !answer ? 'sem resposta conhecida' : ok ? 'certo' : before.includes(true) ? 'VOLTOU A ERRAR' : 'errado';
  if (answer) runs[ALGORITHM] = ok;
  console.log(`${state.padEnd(16)} ${file}: queria ${answer ?? '?'}; veio ${first ? `${first.title.title} ${Math.round(first.confidence * 100)}%` : 'nada'} (${found.kind})`);
}
writeFileSync(log, JSON.stringify(past, null, 1));
