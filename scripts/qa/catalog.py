"""Monta um catálogo local com códigos, nomes originais e popularidade REAIS do TMDB (lista diária pública,
que não exige chave) e nomes brasileiros, elenco e direção do Wikidata. Serve para testar sem chave.
Uso: python scripts/qa/catalog.py   (precisa de qa-local/catalog/movie.json.gz e tv_series.json.gz)"""
import gzip, json, os, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = 'qa-local/catalog'
def ask(sparql, tries=5):
    body = urllib.parse.urlencode({'query': sparql, 'format': 'json'}).encode()
    for n in range(tries):
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=body, headers={'User-Agent': 'title-catalog-test/1.0'})
            return json.load(urllib.request.urlopen(req, timeout=70))['results']['bindings']
        except Exception as e:
            time.sleep(6 * (n + 1)); last = e
    print('falhou:', last, flush=True); return []

def load(name, key):
    with gzip.open(f'{HERE}/{name}.json.gz', 'rt', encoding='utf8') as f:
        rows = [json.loads(l) for l in f]
    rows = [r for r in rows if not r.get('adult')]
    rows.sort(key=lambda r: -r['popularity'])
    return [(r['id'], r[key], r['popularity']) for r in rows]

def names(prop, dates, ids):
    v = ' '.join(f'"{i}"' for i in ids)
    q = f'''SELECT ?id ?k ?v WHERE {{ VALUES ?id {{ {v} }} ?i wdt:{prop} ?id .
      {{ ?i rdfs:label ?v FILTER(LANG(?v) IN ("pt-br","pt","en","mul")) BIND(LANG(?v) AS ?k) }}
      UNION {{ ?i skos:altLabel ?v FILTER(LANG(?v) IN ("pt-br","pt")) BIND("alt" AS ?k) }}
      UNION {{ ?i {dates} ?d BIND(STR(YEAR(?d)) AS ?v) BIND("y" AS ?k) }} }}'''
    return [(b['id']['value'], b['k']['value'], b['v']['value']) for b in ask(q) if {'id','k','v'} <= b.keys()]

def credits(prop, job):
    ids, props, kind = job
    v = ' '.join(f'"{i}"' for i in ids)
    q = f'''SELECT ?id ?v WHERE {{ VALUES ?id {{ {v} }} ?i wdt:{prop} ?id . ?i {props} ?p . ?p rdfs:label ?v FILTER(LANG(?v)="en") }}'''
    return [(b['id']['value'], kind, b['v']['value']) for b in ask(q, 3) if {'id', 'v'} <= b.keys()]

def run(fn, jobs, label):
    out, t = [], time.time()
    with ThreadPoolExecutor(3) as pool:   # o serviço aceita até 5 consultas por vez
        for n, rows in enumerate(pool.map(fn, jobs)):
            out += rows
            if n % 40 == 0: print(label, n, 'de', len(jobs), len(out), f'{time.time()-t:.0f}s', flush=True)
    return out

chunks = lambda ids, n: [ids[i:i + n] for i in range(0, len(ids), n)]
for name, key, media, prop, dates, top, topc in [('movie', 'original_title', 'movie', 'P4947', 'wdt:P577', 70000, 15000), ('tv_series', 'original_name', 'tv', 'P4983', '(wdt:P580|wdt:P577)', 30000, 6000)]:
    if os.path.exists(f'{HERE}/{media}.json'): continue
    rows = load(name, key)
    data = {str(i): {'id': i, 'o': o, 'p': p} for i, o, p in rows}
    for i, k, v in run(lambda c: names(prop, dates, c), chunks([r[0] for r in rows[:top]], 400), media + ' nomes'):
        d = data[i]
        if k == 'y': d['y'] = min(int(v), d.get('y', 9999))
        elif k == 'alt': d.setdefault('alt', []).append(v)
        else: d[k] = v
    json.dump(list(data.values()), open(f'{HERE}/{media}.json', 'w', encoding='utf8'), ensure_ascii=False)
    print(media, 'nomes prontos', flush=True)
    jobs = [(c, p, k) for c in chunks([r[0] for r in rows[:topc]], 100) for p, k in (('wdt:P161', 'cast'), ('(wdt:P57|wdt:P170)', 'crew'))]
    for i, k, v in run(lambda j: credits(prop, j), jobs, media + ' elenco'):
        d = data[i]
        if v not in d.setdefault(k, []): d[k].append(v)
    json.dump(list(data.values()), open(f'{HERE}/{media}.json', 'w', encoding='utf8'), ensure_ascii=False)
    print(media, len(data), 'com nome brasileiro:', sum('pt-br' in d for d in data.values()), flush=True)
print('fim')
