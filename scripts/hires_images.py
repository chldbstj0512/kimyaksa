# 에누리 카탈로그의 원본(og:image, 1000px)을 받아 앱용 WebP 2종으로 저장 (상세 640px, 목록 240px)
import io,json,os,re,sys,time,urllib.request
from PIL import Image
env=dict(l.strip().split('=',1) for l in open('.env') if l.startswith('EXPO_PUBLIC'))
H={'apikey':env['EXPO_PUBLIC_SUPABASE_KEY']}
UA={'User-Agent':'Mozilla/5.0 (kimyaksa image refresh)'}
rows=json.load(urllib.request.urlopen(urllib.request.Request(env['EXPO_PUBLIC_SUPABASE_URL']+'/rest/v1/products?select=id,image_source&image_url=not.is.null&image_source=like.*enuri*&limit=2000',headers=H)))
os.makedirs('public/img/f',exist_ok=True);os.makedirs('public/img/t',exist_ok=True)
from concurrent.futures import ThreadPoolExecutor
done=fail=0
def one(r):
    global done,fail
    f=f"public/img/f/{r['id']}.webp"
    if os.path.exists(f): done+=1;return
    try:
        html=urllib.request.urlopen(urllib.request.Request(r['image_source'],headers=UA),timeout=20).read().decode('utf-8','ignore')
        m=re.search(r'og:image" content="([^"]+)',html)
        b=urllib.request.urlopen(urllib.request.Request(m.group(1),headers=UA),timeout=20).read()
        im=Image.open(io.BytesIO(b)).convert('RGB')
        for size,q,path in((640,82,f),(240,78,f"public/img/t/{r['id']}.webp")):
            c=im.copy();c.thumbnail((size,size),Image.LANCZOS)
            bg=Image.new('RGB',(size,size),'white');bg.paste(c,((size-c.width)//2,(size-c.height)//2));bg.save(path,'WEBP',quality=q,method=4)
        done+=1
    except Exception as e:
        fail+=1;print('fail',r['id'],str(e)[:60],flush=True)
    time.sleep(0.3)
with ThreadPoolExecutor(6) as ex: list(ex.map(one,rows))
print('done',done,'fail',fail,'of',len(rows))
