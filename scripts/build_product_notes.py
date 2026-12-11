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
out = {}
with gzip.open(sys.argv[1], 'rt', encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        pid = want.get(r['PRDLST_REPORT_NO'])
        if pid and str(pid) not in out:
            out[str(pid)] = {'fn': clean(r['PRIMARY_FNCLTY']), 'caution': clean(r['IFTKN_ATNT_MATR_CN'])}
os.makedirs('public/notes', exist_ok=True)
for k, v in out.items():
    json.dump(v, open(f'public/notes/{k}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('report_no', len(want), 'matched', len(out), )
k = next(iter(out)); print(k, json.dumps(out[k], ensure_ascii=False)[:400])
