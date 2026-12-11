# NIH DSLD(퍼블릭 도메인)에서 수입·직구 제품 라벨을 받아 한국 단위로 변환
import json,re,time,urllib.parse,urllib.request
B='https://api.ods.od.nih.gov/dsld/v9'
def get(u):
    for _ in range(3):
        try: return json.load(urllib.request.urlopen(u,timeout=25))
        except Exception: time.sleep(2)
    return None
norm=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
MAP=[('vitamin c','비타민C'),('vitamin d','비타민D'),('vitamin k','비타민K'),('vitamin e','비타민E'),('vitamin a','비타민A'),('thiamin','비타민B1'),('vitamin b1','비타민B1'),('riboflavin','비타민B2'),('vitamin b2','비타민B2'),('niacin','나이아신'),('vitamin b6','비타민B6'),('folate','엽산'),('folic','엽산'),('vitamin b12','비타민B12'),('biotin','비오틴'),('pantothen','판토텐산'),('calcium','칼슘'),('magnesium','마그네슘'),('zinc','아연'),('selenium','셀렌'),('copper','구리'),('manganese','망간'),('chromium','크롬'),('molybdenum','몰리브덴'),('iodine','요오드'),('iron','철'),('coenzyme q','코엔자임Q10'),('coq','코엔자임Q10'),('ubiquin','코엔자임Q10'),('silymarin','실리마린'),('milk thistle','실리마린'),('methylsulfonylmethane','MSM'),('msm','MSM'),('theanine','L-테아닌'),('glucosamine','글루코사민'),('chondroitin','콘드로이친'),('saw palmetto','쏘팔메토 추출물'),('red yeast','홍국'),('egcg','EGCG'),('epigallocatechin','EGCG'),('green tea','녹차추출물'),('glutathione','글루타치온'),('collagen','콜라겐'),('lutein','루테인'),('lycopene','라이코펜')]
UNIT={'mg':'mg','gram(s)':'g','g':'g','mcg':'μg','µg':'μg','mcg rae':'μg','mcg dfe':'μg','iu':'IU','cfu':'CFU','billion cfu':'억CFU'}
KUNIT={'비타민A':'μgRAE','비타민E':'mgα-TE','나이아신':'mgNE'}
def kor(name,group):
    s=(group+' '+name).lower()
    for k,v in MAP:
        if k in s: return v
    return None
def conv(ko,q,u):
    u=u.lower().strip()
    if u.startswith('gram'): return q*1000,'mg'
    if u in('mcg','µg','mcg rae','mcg dfe') or u.startswith('mcg'): u='μg'
    if u=='iu':
        if ko=='비타민D': return q/40,'μg'
        if ko=='비타민E': return round(q*0.67,1),'mgα-TE'
        if ko=='비타민A': return round(q*0.3),'μgRAE'
        return None
    if 'cfu' in u: return q*(1e9 if 'billion' in u else 1),'CFU'
    if u not in('mg','μg'): return None
    return q,KUNIT.get(ko,u)
out={}
for line in open('scripts/dsld_queries.txt',encoding='utf-8'):
    pid,brand,name=line.rstrip('\n').split('|')
    r=get(f"{B}/search-filter?"+urllib.parse.urlencode({'q':f'{brand} {name}','size':10}))
    hits=[h['_source']|{'id':h['_id']} for h in (r or {}).get('hits',[])]
    hits=[h for h in hits if norm(brand)[:5] in norm(h.get('brandName','')) and not h.get('offMarket')] or [h for h in hits if norm(brand)[:5] in norm(h.get('brandName',''))]
    if not hits: out[pid]={'q':f'{brand} {name}','found':False};continue
    words=[w for w in re.findall(r'[a-z0-9]+',name.lower()) if len(w)>1]
    best=max(hits,key=lambda h:(sum(w in h.get('fullName','').lower() for w in words),h.get('entryDate','')))
    lab=get(f"{B}/label/{best['id']}")
    if not lab: out[pid]={'q':f'{brand} {name}','found':False};continue
    srv=(lab.get('servingSizes') or [{}])[0];daily=srv.get('minDailyServings') or 1
    ings={};forms={}
    def walk(rows):
        for row in rows:
            ko=kor(row.get('name',''),row.get('ingredientGroup') or '')
            q=(row.get('quantity') or [{}])[0]
            if ko and q.get('quantity') not in (None,0):
                c=conv(ko,q['quantity']*daily,q.get('unit',''))
                if c and ko not in ings:
                    ings[ko]=[round(c[0],4),c[1]]
                    fs=[f['name'] for f in row.get('forms') or [] if f.get('name')]
                    if fs: forms[ko]=', '.join(fs)[:120]
            walk(row.get('nestedRows') or [])
    walk(lab.get('ingredientRows') or [])
    # EPA+DHA 합산
    epa=dha=None
    for row in lab.get('ingredientRows') or []:
        for rr in [row]+(row.get('nestedRows') or []):
            n=(rr.get('name') or '').lower();q=(rr.get('quantity') or [{}])[0]
            if q.get('unit','').lower()=='mg' and q.get('quantity'):
                if n.startswith('epa') or 'eicosapent' in n: epa=q['quantity']*daily
                if n.startswith('dha') or 'docosahex' in n: dha=q['quantity']*daily
    if epa or dha: ings['EPA+DHA']=[round((epa or 0)+(dha or 0),1),'mg']
    out[pid]={'q':f'{brand} {name}','found':True,'dsld_id':best['id'],'fullName':lab.get('fullName'),'brand':lab.get('brandName'),'daily_servings':daily,'ings':ings,'forms':forms}
    time.sleep(0.3)
json.dump(out,open('scripts/dsld_result.json','w'),ensure_ascii=False,indent=0)
ok=[k for k,v in out.items() if v['found'] and v['ings']]
print('found',sum(v['found'] for v in out.values()),'with ings',len(ok),'/',len(out))
for k,v in out.items(): print(k,'✓' if v.get('ings') else '✗',v['q'],'→',v.get('fullName'),len(v.get('ings',{})),list(v.get('forms',{}).items())[:1])
