import { Store } from '../src/core/db/store';
import { IdentificationQueue, type QueueDeps, type QueueResult } from '../src/core/identify/queue';
import type { LinkPhase } from '../src/core/types';
import { mockPopular, mockTmdb } from './catalog';
import { openStore } from './helpers';

export const REEL = 'https://www.instagram.com/reel/abc/';

export async function setup(over: Partial<QueueDeps> = {}, store?: Store) {
  const s = store ?? (await openStore());
  const tmdb = mockTmdb();
  const results: QueueResult[] = [];
  const phases: LinkPhase[] = [];
  const discarded: string[] = [];
  let clock = 1_000_000;
  const queue = new IdentificationQueue({
    store: s,
    catalog: tmdb,
    media: { ocr: async () => null, speech: async () => null, discard: async (m) => void discarded.push(m.uri) },
    popular: () => mockPopular(tmdb),
    save: async (keys, link) => {
      let outcome: 'added' | 'exists' = 'exists';
      for (const key of keys) {
        const [media, id] = key.split(':') as ['movie' | 'tv', string];
        if ((await s.addItem(link.libraryId, await tmdb.details(media, Number(id)), { reelUrl: link.url })) === 'added') outcome = 'added';
      }
      return outcome;
    },
    onChange: async () => {
      for (const l of await s.links('pending')) if (phases.at(-1) !== l.phase) phases.push(l.phase);
    },
    onResult: (r) => void results.push(r),
    now: () => clock,
    ...over,
  });
  return { s, queue, results, phases, discarded, advance: (ms: number) => (clock += ms) };
}
