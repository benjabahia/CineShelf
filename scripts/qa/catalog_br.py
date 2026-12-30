"""Completa os nomes brasileiros do catálogo local com a Wikipédia em português (API pública, sem chave).
Uso: python scripts/qa/catalog_br.py [movie|tv] [quantos]   -> qa-local/catalog/br-<tipo>.json"""
import gzip, json, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.stdout.reconfigure(encoding='utf8')
HERE, UA = 'qa-local/catalog', {'User-Agent': 'title-catalog-test/1.0'}
media, top = sys.argv[1], int(sys.argv[2])
name, prop = {'movie': ('movie', 'P4947'), 'tv': ('tv_series', 'P4983')}[media]

def call(url, body, tries=5):
    for n in range(tries):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, data=urllib.parse.urlencode(body).encode(), headers=UA), timeout=60))
        except Exception as e:
            # Respeita o limite do serviço: espera o que ele pedir antes de tentar de novo.
            err = e; time.sleep(max(int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 0), 10 * (n + 1)))
    print('falhou:', err, flush=True); return None

def articles(ids):
    v = ' '.join(f'"{i}"' for i in ids)
    q = f'SELECT ?id ?v WHERE {{ VALUES ?id {{ {v} }} ?i wdt:{prop} ?id . ?a schema:about ?i ; schema:isPartOf <https://pt.wikipedia.org/> ; schema:name ?v }}'
    r = call('https://query.wikidata.org/sparql', {'query': q, 'format': 'json'})
    return [(b['id']['value'], b['v']['value']) for b in r['results']['bindings']] if r else []

clean = lambda s: re.sub(r"\s+", ' ', re.sub(r"<ref.*?(?:/>|</ref>)|<[^>]+>|\{\{[^{}]*\}\}|'{2,}|\[\[(?:[^|\]]*\|)?|\]\]|&nbsp;", ' ', s)).strip(' "“”\n')
FIELD = re.compile(r'\|\s*t[íi]tulo[-_ ]?(br|bra|brasil|pt|prt|por)\s*=[ \t]*([^\n]*)', re.I)
LEAD = re.compile(r"\(\s*(?:\w+: )?(?:no )?(?:\{\{)?(?:bra|br|Brasil)(?:\}\})?\s*[:|]\s*'{2,}(.+?)'{2,}", re.I)
PBPE = re.compile(r'\{\{\s*(?:PBPE|br-pt|BR-PT|título em português|PEPB)\s*\|([^{}]*)\}\}', re.I)
def names(text):
    out = {}
    for k, v in FIELD.findall(text):
        v = clean(re.split(r'<br\s*/?>', v)[0])
        if v and len(v) < 90: out.setdefault('br' if k.lower().startswith('b') else 'pt', v)
    m = LEAD.search(text)
    if m and 'br' not in out: out['br'] = clean(m[1])
    m = PBPE.search(text)
    if m: out['pbpe'] = m[0][:160]
    return out

def content(titles):
    r = call('https://pt.wikipedia.org/w/api.php', {'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'rvsection': 0, 'titles': '|'.join(titles), 'format': 'json', 'formatversion': 2, 'maxlag': 5})
    return {p['title']: p['revisions'][0]['slots']['main'].get('content', '') for p in r['query']['pages'] if p.get('revisions')} if r and 'query' in r else {}

chunks = lambda x, n: [x[i:i + n] for i in range(0, len(x), n)]
rows = sorted((r for r in map(json.loads, gzip.open(f'{HERE}/{name}.json.gz', 'rt', encoding='utf8')) if not r.get('adult')), key=lambda r: -r['popularity'])
t = time.time()
with ThreadPoolExecutor(2) as pool:
    found = dict(p for part in pool.map(articles, chunks([r['id'] for r in rows[:top]], 400)) for p in part)
print(media, 'artigos', len(found), f'{time.time()-t:.0f}s', flush=True)
out = {}
texts = {}
for n, part in enumerate(chunks(sorted(set(found.values())), 50)):
    texts.update(content(part))
    time.sleep(1.5)
    if n % 20 == 0: print(media, 'textos', len(texts), f'{time.time()-t:.0f}s', flush=True)
for i, a in found.items():
    out[i] = {'article': re.sub(r'\s*\((?:filme|s[ée]rie|telefilme|programa|miniss|desenho|\d{4}).*?\)$', '', a), **names(texts.get(a, ''))}
json.dump(out, open(f'{HERE}/br-{media}.json', 'w', encoding='utf8'), ensure_ascii=False)
print('fim', media, len(out), 'com título brasileiro:', sum('br' in v for v in out.values()), 'pbpe', sum('pbpe' in v for v in out.values()), f'{time.time()-t:.0f}s')
