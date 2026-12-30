"""Medidas de uma ou mais rodadas de evaluate.mts e a planilha por Reel.
Uso: python scripts/qa/summary.py <rodada>... [--csv docs/qa/QA_RESULTS.csv]
A planilha leva só código público, título e resultado: nada do texto dos Reels."""
import csv, json, sys

args = sys.argv[1:]
out = args.pop(args.index('--csv') + 1) if '--csv' in args else None
args = [a for a in args if a != '--csv']
VERSION = {'tmdb-109': '2026.12.29-d', 'tmdb-final': '2026.12.29-d', 'tmdb-grupo2': '2026.12.29-d', 'tmdb-antigas-109': '2026.12.29-a', 'tmdb-antigas-final': '2026.12.29-a', 'tmdb-antigas-grupo2': '2026.12.29-a', 'base-inicial': '2026.12.29-a', 'congelado-109': '2026.12.29-b', 'final': '2026.12.29-b', 'final-regras-antigas': '2026.12.29-a', 'd-109': '2026.12.29-d', 'd-final': '2026.12.29-d', 'd-grupo2': '2026.12.29-d', 'v3-109': '2026.12.29-c', 'v3-final': '2026.12.29-c', 'grupo2': '2026.12.29-c', 'grupo2-regras-antigas': '2026.12.29-a', 'grupo2-b': '2026.12.29-b'}
pct = lambda a, b: f'{a}/{b} ({round(100 * a / b)}%)' if b else '-'

def origin(r):
    if r['kind'] == 'inconclusivo': return 'inconclusivo'
    if r['auto'] and not r['autoRight']: return 'decisão: salvou errado'
    if not r['want']: return '' if not r['top'] else 'sugeriu sem haver título'
    if r['kind'] == 'um título':
        if r['autoRight']: return ''
        if r['first']: return 'confiança: certo em primeiro, pediu confirmação'
        if r['any']: return 'ordem: certo entre as opções'
        return 'catálogo de teste sem o título' if False in r['inCatalog'] else 'pistas: título não encontrado'
    if not r['missing']: return ''
    return 'lista incompleta' + ('; falta no catálogo de teste' if False in r['inCatalog'] else '')

table = []
for name in args:
    rows = json.load(open(f'qa-local/runs/{name}.json', encoding='utf8'))['rows']
    valid = [r for r in rows if r['kind'] != 'inconclusivo']
    one = [r for r in valid if r['kind'] == 'um título']
    autos = [r for r in valid if r['auto']]
    n = lambda f, l=one: sum(1 for r in l if f(r))
    print(f'\n## {name} ({len(rows)} Reels, {len(rows) - len(valid)} inconclusivos)')
    print('um título: certo em primeiro', pct(n(lambda r: r['first']), len(one)))
    print('um título: certo entre as opções', pct(n(lambda r: r['any']), len(one)))
    print('um título: salvou sozinho o certo', pct(n(lambda r: r['autoRight']), len(one)))
    print('um título: pediu confirmação com o certo na lista', pct(n(lambda r: r['any'] and not r['auto']), len(one)))
    print('um título: não encontrou', pct(n(lambda r: not r['any'] and not r['auto']), len(one)), '| falta no catálogo', n(lambda r: not r['any'] and False in r['inCatalog']))
    print('todos: precisão ao salvar', pct(n(lambda r: r['autoRight'], autos), len(autos)), '| salvou errado', n(lambda r: not r['autoRight'], autos), 'de', len(valid))
    print('todos: taxa de salvamento', pct(len(autos), len(valid)), '| confirmação', pct(n(lambda r: not r['auto'] and r['outcome'] == 'review', valid), len(valid)), '| nada', pct(n(lambda r: r['outcome'] == 'unknown', valid), len(valid)))
    none = [r for r in valid if not r['want']]
    print('sem título: sugeriu algo (falso positivo)', pct(n(lambda r: r['outcome'] != 'unknown', none), len(none)))
    many = [r for r in valid if len(r['want']) > 1]
    print('listas e montagens: títulos achados', pct(sum(len(r['found']) for r in many), sum(len(r['want']) for r in many)), '| marcados errados', sum(len(r['tickedWrong']) for r in valid))
    print('tempo médio só das regras, no PC', round(sum(r['ms'] for r in rows) / max(1, len(rows))), 'ms')
    for m in ('caption', 'ocr', 'speech'):
        used = [r for r in one if r['methods'] and r['methods'][-1] == m]
        print(f'  parou em {m}: certo em primeiro', pct(n(lambda r: r['first'], used), len(used)))
    for r in rows:
        table.append([r['code'], name, VERSION.get(name, ''), r['group'], r['kind'], ' | '.join(r['want']), ' | '.join(r['found']) if len(r['want']) > 1 else (r['top'][0] if r['top'] else ''), 'sim' if r['auto'] else 'não', 'sim' if r['outcome'] == 'review' else 'não', 'inconclusivo' if r['kind'] == 'inconclusivo' else 'sim' if (r['autoRight'] or r['first']) or (len(r['want']) > 1 and not r['missing']) or (not r['want'] and not r['top']) else 'parcial' if r['any'] else 'não', '+'.join(r['methods']), origin(r)])
if out:
    with open(out, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(['reel', 'rodada', 'versao_algoritmo', 'grupo', 'classe', 'esperado', 'obtido', 'salvo_sozinho', 'pediu_confirmacao', 'correto', 'evidencias', 'origem_do_erro'])
        w.writerows(table)
