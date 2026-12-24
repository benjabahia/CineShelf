import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTaste, genreFit, recommend, type Source } from '../src/core/recommend/engine';
import { EMPTY_STATE, type PersonalState, type ShelfItem, type Title } from '../src/core/types';
import { summary, title } from './helpers';

const SCI = { id: 878, name: 'Ficção científica' };
const ROM = { id: 10749, name: 'Romance' };
const item = (t: Title, state: Partial<PersonalState> = {}): ShelfItem => ({
  title: t, libraryId: 'personal', addedAt: 1, addedByName: null, reelUrl: null, state: { ...EMPTY_STATE, ...state },
});
const none: Source = { recommendations: async () => [], discover: async () => [] };

test('nota baixa reduz o peso do gênero', () => {
  const t = buildTaste([
    item(title(1, 'A', { genres: [SCI] }), { rating: 5 }),
    item(title(2, 'B', { genres: [ROM] }), { rating: 1 }),
  ]);
  assert.ok(genreFit([878], t.genres) > 0);
  assert.ok(genreFit([10749], t.genres) < 0);
});

test('prioriza afinidade, exclui o que já está na estante e explica o motivo', async () => {
  const shelf = [item(title(1, 'A Origem', { genres: [SCI], directors: [{ id: 525, name: 'Nolan' }] }), { favorite: true })];
  const r = await recommend(shelf, {
    recommendations: async () => [summary(1, 'A Origem'), summary(3, 'Romântico', { genreIds: [10749] }), summary(2, 'Matrix', { genreIds: [878] })],
    discover: async (_, p) => (p.with_crew === 525 ? [summary(4, 'Interestelar', { genreIds: [878] })] : []),
  });
  assert.deepEqual(r.map((x) => x.title.title), ['Interestelar', 'Matrix', 'Romântico']);
  assert.equal(r[0]!.reason, 'Da filmografia de Nolan');
  assert.equal(r[1]!.reason, 'Porque você salvou A Origem');
});

test('estante vazia não consulta; falha parcial é tolerada; falha total é informada', async () => {
  assert.deepEqual(await recommend([], none), []);
  const shelf = [item(title(1, 'A', { genres: [SCI] }))];
  const partial = await recommend(shelf, { recommendations: async () => { throw new Error('x'); }, discover: async () => [summary(2, 'B', { genreIds: [878] })] });
  assert.equal(partial.length, 1);
  const fail = async () => { throw new Error('offline'); };
  await assert.rejects(recommend(shelf, { recommendations: fail, discover: fail }), /offline/);
});
