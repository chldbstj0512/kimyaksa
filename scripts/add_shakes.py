# 단백질 쉐이크: 에누리에서 단품 사진·가격 수집 → SQL 생성 (영양성분은 식약처 가공식품 DB로 별도)
import io,json,os,re,time,urllib.parse,urllib.request
from PIL import Image
UA={'User-Agent':'Mozilla/5.0 (kimyaksa)'}
SET=re.compile(r'세트|\d+\s*개입?\s*x|x\s*\d|X\s*\d|\d+박스|묶음|\+\s*\d|1\+1|증정|\d+개\s*\(|\d+팩')
def fetch(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=20).read()
rows=[];no=1200
for line in open('scripts/shakes.txt',encoding='utf-8'):
    b,n=line.strip().split('|');no+=1;q=f'{b} {n}'
    h=fetch('https://www.enuri.com/search.jsp?'+urllib.parse.urlencode({'keyword':q})).decode('utf-8','ignore')
    items=[]
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>',h,re.S):
        try: d=json.loads(m.group(1))
        except Exception: continue
        if d.get('@type')=='ItemList': items+=[e['item'] for e in d['itemListElement']]
    tk=[t for t in re.split(r'\s+',n.lower()) if len(t)>1];best=None
    for it in items:
        nm=it['name'].lower();s=sum(t in nm.replace(' ','') or t in nm for t in tk)/len(tk)-(0.5 if SET.search(it['name']) else 0)+(0.1 if 'url' not in it else 0)
        if not best or s>best[0]: best=(s,it)
    r={'no':no,'brand':b,'name':n,'ok':False}
    if best and best[0]>=0.6:
        it=best[1];r.update(match=it['name'],price=it['offers'].get('lowPrice') or it['offers'].get('price'),score=round(best[0],2))
        img=None
        if 'url' not in it:
            m=re.search(r'og:image" content="([^"]+)',fetch(f"https://price.enuri.com/catalog/{it['sku']}").decode('utf-8','ignore'));img=m and m.group(1)
        img=img or it.get('image')
        try:
            im=Image.open(io.BytesIO(fetch(img))).convert('RGB')
            for size,q2,dd in((640,82,'f'),(240,78,'t')):
                c=im.copy();c.thumbnail((size,size),Image.LANCZOS);bg=Image.new('RGB',(size,size),'white');bg.paste(c,((size-c.width)//2,(size-c.height)//2));bg.save(f'public/img/{dd}/s{no}.webp','WEBP',quality=q2)
            r['ok']=True
        except Exception as e: r['err']=str(e)[:50]
    rows.append(r);print(r['no'],'✓' if r['ok'] else '✗',q,'→',r.get('match','')[:45],r.get('price'));time.sleep(0.5)
json.dump(rows,open('scripts/shakes_result.json','w'),ensure_ascii=False)
