import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Button, CautionFoot, Failed, go, Header, IngredientCautions, Loading, Note, Sources, Thumb, TwoPills } from '@/components/dual';
import { loadCatalog, useCatalog, type Item } from '@/lib/catalog';
import { cautionsOf, findConflict } from '@/lib/cautions';
import { D, PILL, X } from '@/lib/design';
import { amt, compare, loadFacts, type Row, type Shared } from '@/lib/nutrition';
import { track } from '@/lib/track';

/** 받침에 맞춰 '이/가' */
const iga = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? '이' : '가') : '가'; };

function SharedRow({ s, last }: { s: Shared; last: boolean }) {
  const scale = Math.max(s.total, s.upper ?? 0);
  return (
    <View style={{ paddingVertical: 18, borderBottomWidth: last ? 0 : 1, borderColor: D.line, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={[X.h3, { flexShrink: 1 }]}>{s.ingredient}</Text>
        <Text style={[X.h3, { marginLeft: 'auto', color: s.over ? D.warn : D.ink }]}>합계 {amt(s.total, s.row)}</Text>
      </View>
      <View>
        <View style={{ height: 16, borderRadius: 8, backgroundColor: D.bg, flexDirection: 'row', overflow: 'hidden', gap: 2 }}>
          {s.parts.map((x) => <View key={x.idx} style={{ width: `${(x.amount / scale) * 100}%`, backgroundColor: PILL[x.idx % 4].fg }} />)}
        </View>
        {s.upper != null && <View style={{ position: 'absolute', top: -4, height: 24, width: 2, borderRadius: 1, backgroundColor: D.ink, left: `${Math.min(99.4, (s.upper / scale) * 100)}%` }} />}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 }}>
        {s.parts.map((x) => <View key={x.idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PILL[x.idx % 4].fg }} /><Text style={X.small}>{amt(x.amount, s.row)}</Text></View>)}
        {s.upper != null ? <Text style={[X.small, { marginLeft: 'auto' }, s.over && { color: D.warn, fontWeight: '600' }]}>{s.over ? '하루 상한 ' : '상한 '}{amt(s.upper, s.row)}{s.over ? '을 넘어요' : ''}</Text> : s.pct != null ? <Text style={[X.small, { marginLeft: 'auto' }]}>기준치의 {s.pct.toLocaleString('ko-KR')}%</Text> : null}
      </View>
    </View>
  );
}

export default function Combo() {
  const idsParam = useLocalSearchParams<{ ids?: string }>().ids ?? '';
  const { cat, items, failed } = useCatalog();
  const [res, setRes] = useState<{ ids: string; all: Row[][] } | null>(null);
  const [bad, setBad] = useState(false);
  const [asked, setAsked] = useState(false);
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState(false);
  const ids = idsParam.split(',').map(Number).filter(Boolean).slice(0, 4);

  useEffect(() => {
    let on = true;
    const list = idsParam.split(',').map(Number).filter(Boolean).slice(0, 4);
    Promise.all([loadFacts(list), loadCatalog()]).then(([all, book]) => {
      if (!on) return;
      setRes({ ids: idsParam, all });
      const c = compare(all);
      track('view_combo', { ids: list, shared: c.filter((x) => x.shared).length, over: c.filter((x) => x.over).length, conflict: !!findConflict(all.map((r) => r.map((x) => x.ingredient)), book) });
    }).catch(() => on && setBad(true));
    return () => { on = false; };
  }, [idsParam]);

  if (failed || bad || (items && ids.length < 2)) return <><Header /><Failed /></>;
  if (!cat || !items || !res || res.ids !== idsParam) return <><Header /><Loading /></>;
  const ps = ids.map((id) => items.find((x) => x.id === id)).filter(Boolean) as Item[];
  const found = compare(res.all);
  const shared = found.filter((x) => x.shared);
  const over = found.filter((x) => x.over);
  const upperSources = [...new Set(found.flatMap((x) => x.row.upper_source ?? []))];
  const solo = found.filter((x) => !x.shared);
  const empty = ps.filter((_, i) => !res.all[i]?.length);
  const known = res.all.filter((r) => r.length).length;
  const ings = res.all.map((r) => r.map((x) => x.ingredient));
  const conflict = findConflict(ings, cat);
  const cautions = ings.map((x) => cautionsOf(x, cat));
  const title = conflict ? (ps.length === 2 ? '이 두 제품은 같이 먹지 않는 게 좋아요' : `이 중 ${conflict.products.length}개는 같이 먹지 않는 게 좋아요`)
    : over.length ? `${over[0].ingredient}${iga(over[0].ingredient)} 하루 상한을 넘어요`
    : shared.length ? `겹치는 성분이 ${shared.length}가지 있어요`
    : known < 2 ? '아직 비교할 수 없어요' : '겹치는 성분을 찾지 못했어요';
  const desc = conflict ? `${conflict.reason} 아래에서 성분별로 확인해 보세요.`
    : over.length ? '표시된 하루 섭취량대로 모두 드셨을 때 기준이에요. 계속 드시기 전에 의사나 약사와 상의해 보세요.'
    : shared.length ? '겹친다고 모두 문제가 되는 건 아니에요. 합치면 얼마나 되는지 확인해 보세요.'
    : known < 2 ? '성분 정보가 없는 제품이 있어요.' : '등록된 성분끼리 비교한 결과예요.';
  const list = more ? shared : shared.slice(0, 5);

  const share = async () => {
    const origin = Platform.OS === 'web' ? window.location.origin : 'https://mydoal.vercel.app';
    const url = `${origin}/combo?ids=${ids.join(',')}&utm_source=share`;
    const text = `${ps.map((p) => p.name).join(' + ')}, 같이 먹으면?`;
    track('share_click', { ids });
    if (Platform.OS !== 'web') { await Share.share({ message: `${text} ${url}` }).catch(() => {}); return; }
    if (navigator.share) {
      try { await navigator.share({ title: '두알', text, url }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; } // 공유 창을 그냥 닫은 경우
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { window.prompt('아래 링크를 복사해 주세요', url); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="같이 먹으면" />
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={{ marginHorizontal: 20, padding: 24, borderRadius: 28, backgroundColor: conflict || over.length ? D.warnBg : D.bg, gap: 10 }}>
          <TwoPills size={44} apart={!shared.length && !conflict} />
          <Text style={[X.h1, { marginTop: 8 }]}>{title}</Text>
          <Text style={[X.body, { color: D.sub }]}>{desc}</Text>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 24, gap: 10 }}>
          {ps.map((p, i) => {
            const rows = res.all[i] ?? [];
            const n = cautions[i].length;
            return (
              <View key={p.id} style={n ? { borderWidth: 1, borderColor: D.line, borderRadius: 24, padding: 18, gap: 18 } : null}>
                <Pressable onPress={() => { track('combo_product_open', { product_id: p.id }); go(`/p/${p.id}`); }} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Thumb p={p} size={52} tint={PILL[i % 4].bg} />
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: PILL[i % 4].fg }} />
                  <View style={{ flex: 1 }}><Text style={X.cap}>{p.brand}</Text><Text style={[X.body, { fontWeight: '600' }]} numberOfLines={2}>{p.name}</Text></View>
                </Pressable>
                {n > 0 && <IngredientCautions list={cautions[i]} />}
                {n > 0 && rows.length > 1 && <Text style={X.cap}>이 밖의 성분은 등록된 주의 정보가 없어요</Text>}
              </View>
            );
          })}
          {empty.length > 0 && <Text style={[X.small, { color: D.warn }]}>{empty.map((p) => p.name).join(', ')}은 성분 정보가 없어 비교에서 빠졌어요.</Text>}
          {ids.length < 4 && <Pressable onPress={() => { track('combo_add_more', { n: ids.length }); go(`/find?with=${ids.join(',')}`); }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><Text style={X.h3}>+ 하나 더 넣기</Text></Pressable>}
        </View>

        <CautionFoot list={cautions.flat()} />
        {solo.length > 0 && (
          <View style={{ paddingHorizontal: 20, paddingTop: 28 }}>
            <Text style={X.h2}>한 제품만으로 상한을 넘는 성분</Text>
            {solo.map((x, i) => <SharedRow key={x.ingredient + x.unit} s={x} last={i === solo.length - 1} />)}
          </View>
        )}
        {shared.length > 0 && (
          <View style={{ paddingHorizontal: 20, paddingTop: 28 }}>
            <Text style={X.h2}>겹치는 성분 {shared.length}</Text>
            {list.map((x, i) => <SharedRow key={x.ingredient + x.unit} s={x} last={i === list.length - 1} />)}
            {shared.length > 5 && <Button tone="line" label={more ? '접기' : `나머지 ${shared.length - 5}개도 보기`} onPress={() => { setMore(!more); if (!more) track('combo_more', { ids }); }} />}
          </View>
        )}

        <View style={{ padding: 20, paddingTop: 40, gap: 10 }}>
          {asked ? (
            <View accessibilityLiveRegion="polite" style={{ padding: 20, borderRadius: 20, backgroundColor: PILL[1].bg, gap: 4 }}><Text style={X.h3}>의견 고마워요</Text><Text style={X.small}>약사 확인은 아직 준비 중인 기능이에요. 원하는 분이 많은지 먼저 살펴보고 있어요. 지금 궁금한 점은 가까운 약국에 물어봐 주세요.</Text></View>
          ) : <Button label="약사에게도 확인받고 싶어요" onPress={() => { track('pharmacist_want', { ids, over: over.length, shared: shared.length }); setAsked(true); }} />}
          <Button tone="line" label={copied ? '링크를 복사했어요' : '결과 공유하기'} onPress={share} />
          <Pressable onPress={() => { track('combo_restart'); go('/'); }} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={[X.small, { color: D.ink, fontWeight: '600' }]}>다른 영양제 확인하기</Text></Pressable>
        </View>
        {upperSources.length > 0 && <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}><Sources list={upperSources} /></View>}
        <Note>참고용 정보이고 진단이나 처방이 아니에요. 드시는 약이 있거나 질환, 임신·수유 중이라면 의사나 약사에게 먼저 확인해 주세요. 식사로 먹는 양은 포함하지 않았어요.</Note>
      </ScrollView>
    </View>
  );
}
