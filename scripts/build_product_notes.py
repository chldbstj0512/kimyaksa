# C003 전체 파일에서 제품별 주된 기능성·섭취 주의사항을 뽑아 앱용 JSON으로 만든다
import csv, gzip, json, os, re, sys, urllib.request
env = dict(l.strip().split('=', 1) for l in open('.env') if l.startswith('EXPO_PUBLIC'))
url = env['EXPO_PUBLIC_SUPABASE_URL'] + '/rest/v1/products?select=id,report_no&report_no=not.is.null&limit=2000'
rows = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'apikey': env['EXPO_PUBLIC_SUPABASE_KEY']})))
want = {r['report_no']: r['id'] for r in rows}
csv.field_size_limit(10**9)
def clean(s):
    s = re.sub(r'\s+', ' ', (s or '').replace('\r', ' ')).strip()
    parts = [p.strip(' -①②③④⑤⑥⑦⑧⑨⑩·') for p in re.split(r'(?:^|\s)(?:\(\d+\)|\([가-하]\)|\d+\)|\d+\.|[①-⑩]|-\s|※|\[)', s)]
    return [p for p in parts if 3 < len(p) < 200][:6]
def raws(s):
    # 원재료 목록에서 기능성 원료(고시형·개별인정형)만 뽑기
    items, depth, cur = [], 0, ''
    for ch in s or '':
        if ch in '([': depth += 1
        if ch in ')]': depth -= 1
        if ch == ',' and depth == 0: items.append(cur.strip()); cur = ''
        else: cur += ch
    items.append(cur.strip())
    res, seen = [], set()
    for it in items:
        m = re.search(r'\((고시형)\)|\((?:기능성원료인정|개별인정)[^)]*\)', it)
        if not m: continue
        kind = '고시형' if m.group(1) else '개별인정형'
        name = re.sub(r'\((고시형|기능성원료인정[^)]*|개별인정[^)]*)\)', '', it).strip()
        if name and name not in seen: seen.add(name); res.append({'name': name[:60], 'kind': kind})
    return res[:12]
out = {}
with gzip.open(sys.argv[1], 'rt', encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        pid = want.get(r['PRDLST_REPORT_NO'])
        if pid and str(pid) not in out:
            out[str(pid)] = {'fn': clean(r['PRIMARY_FNCLTY']), 'caution': clean(r['IFTKN_ATNT_MATR_CN']), 'raw': raws(r['RAWMTRL_NM'])}
os.makedirs('public/notes', exist_ok=True)
for k, v in out.items():
    json.dump(v, open(f'public/notes/{k}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('report_no', len(want), 'matched', len(out), )
k = next(iter(out)); print(k, json.dumps(out[k], ensure_ascii=False)[:400])
