# 사진(고화질)·가격이 없는 상품을 에누리 검색으로 다시 찾는다 (robots 허용 경로, 천천히)
import io,json,os,re,time,urllib.parse,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
env=dict(l.strip().split('=',1) for l in open('.env') if l.startswith('EXPO_PUBLIC'))
H={'apikey':env['EXPO_PUBLIC_SUPABASE_KEY']};UA={'User-Agent':'Mozilla/5.0 (kimyaksa)'}
rows=json.load(urllib.request.urlopen(urllib.request.Request(env['EXPO_PUBLIC_SUPABASE_URL']+'/rest/v1/products?select=id,brand,name,ref_price,image_url&limit=2000',headers=H)))
todo=[r for r in rows if not os.path.exists(f"public/img/f/{r['id']}.webp")]
SET=re.compile(r'세트|\d+\s*개\s*\(|x\s*\d|X\s*\d|\d+박스|묶음|\+\s*\d+|1\+1|2\+1|증정|\d개월분\s*x')
def fetch(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=20).read()
def toks(s): return [t for t in re.split(r'[\s·&+,()\[\]/_-]+',s.lower()) if len(t)>1]
def save(pid,b):
    im=Image.open(io.BytesIO(b)).convert('RGB')
    if max(im.size)<280: return False
    for size,q,d in((640,82,'f'),(240,78,'t')):
        c=im.copy();c.thumbnail((size,size),Image.LANCZOS)
        bg=Image.new('RGB',(size,size),'white');bg.paste(c,((size-c.width)//2,(size-c.height)//2));bg.save(f'public/img/{d}/{pid}.webp','WEBP',quality=q,method=4)
    return True
out={}
def one(r):
    q=f"{r['brand']} {r['name']}"
    try:
        h=fetch('https://www.enuri.com/search.jsp?'+urllib.parse.urlencode({'keyword':q})).decode('utf-8','ignore')
        items=[]
        for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>',h,re.S):
            try: d=json.loads(m.group(1))
            except Exception: continue
            if d.get('@type')=='ItemList': items+=[e['item'] for e in d['itemListElement']]
        tk=toks(q);best=None
        for it in items:
            nm=it.get('name','');s=sum(t in nm.lower() for t in tk)/max(len(tk),1)
            if SET.search(nm): s-=0.5
            if 'aggregateRating' in it or 'url' not in it: s+=0.15  # 가격비교 카탈로그 우선
            if not best or s>best[0]: best=(s,it)
        if not best or best[0]<0.6: out[r['id']]={'q':q,'ok':False};return
        it=best[1];price=it['offers'].get('lowPrice') or it['offers'].get('price')
        img=None
        if 'url' not in it:  # 카탈로그 → 원본 og:image
            hh=fetch(f"https://price.enuri.com/catalog/{it['sku']}").decode('utf-8','ignore')
            m=re.search(r'og:image" content="([^"]+)',hh);img=m and m.group(1)
        img=img or it.get('image')
        ok=bool(img) and save(r['id'],fetch(img))
        out[r['id']]={'q':q,'ok':ok,'name':it['name'],'score':round(best[0],2),'price':price,'src':f"https://price.enuri.com/catalog/{it['sku']}" if 'url' not in it else it['url']}
    except Exception as e: out[r['id']]={'q':q,'ok':False,'err':str(e)[:60]}
    time.sleep(0.4)
with ThreadPoolExecutor(4) as ex: list(ex.map(one,todo))
json.dump(out,open('scripts/recrawl_result.json','w'),ensure_ascii=False,indent=0)
print('todo',len(todo),'img ok',sum(v['ok'] for v in out.values()))
for k,v in sorted(out.items()): print(k,'✓' if v['ok'] else '✗',v.get('score'),v['q'][:30],'→',(v.get('name') or v.get('err') or '')[:40],v.get('price'))
