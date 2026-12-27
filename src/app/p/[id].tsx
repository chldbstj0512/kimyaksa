import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, CautionFoot, Failed, go, Header, IngredientCautions, Loading, Note, Thumb } from '@/components/dual';
import type { Purpose } from '@/data/ingredientInfo';
import { cautionsOf } from '@/lib/cautions';
import { D, PILL, X } from '@/lib/design';
import { amt, infoOf, isOver, loadRows, pctOf, upperOf, useItems, type Row } from '@/lib/nutrition';
import { track } from '@/lib/track';

const A = PILL[0];

export default function ProductPage() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { items, failed } = useItems();
  const p = items?.find((x) => x.id === id);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [bad, setBad] = useState(false);
  const [sel, setSel] = useState<Purpose | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    loadRows(id).then((r) => { if (on) { setRows(r); track('view_ingredients', { product_id: id, count: r.length }); } }).catch(() => on && setBad(true));
    return () => { on = false; };
  }, [id]);

  const purposes = useMemo(() => {
    const m = new Map<Purpose, number>();
    rows?.forEach((r) => infoOf(r.ingredient)?.purposes.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const max = purposes[0]?.[1] ?? 1;
  const shown = (rows ?? []).filter((r) => !sel || infoOf(r.ingredient)?.purposes.includes(sel)).sort((a, b) => (pctOf(b) ?? -1) - (pctOf(a) ?? -1));
  const pcts = (rows ?? []).map((r) => pctOf(r));
  const groups = [
    { label: '기준치 이상', n: pcts.filter((x) => x != null && x >= 100).length, c: A.fg },
    { label: '기준치 미만', n: pcts.filter((x) => x != null && x < 100).length, c: '#ffc0b1' },
    { label: '비교 기준 없음', n: pcts.filter((x) => x == null).length, c: '#d5d8df' },
  ];

  if (failed || bad) return <><Header /><Failed /></>;
  if (!p || !rows) return <><Header />{items && !p ? <Failed /> : <Loading />}</>;
  return (
    <View style={{ flex: 1 }}>
      <Header />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ paddingHorizontal: 20, flexDirection: 'row', gap: 18, alignItems: 'center' }}>
          <Thumb p={p} size={116} tint={A.bg} />
          <View style={{ flex: 1, gap: 2 }}>
            <Pressable onPress={() => go(`/brand/${encodeURIComponent(p.brand)}`)} accessibilityRole="link" style={{ paddingVertical: 4 }}><Text style={X.small}>{p.brand} ›</Text></Pressable>
            <Text style={X.h2}>{p.name}</Text>
          </View>
        </View>

        {!rows.length ? (
          <View style={{ padding: 20, paddingTop: 48, gap: 16 }}><Text style={X.h1}>이 제품의 성분 정보는{'\n'}아직 준비 중이에요</Text><Text style={X.body}>필요하시면 알려주세요. 많이 찾는 제품부터 채울게요.</Text><Button tone="line" label="이 제품 먼저 채워 주세요" onPress={() => track('missing_product', { product_id: id })} /></View>
        ) : (
          <>
            <View style={{ paddingHorizontal: 20, paddingTop: 36, gap: 14 }}>
              <Text style={X.h1}>성분 {rows.length}가지가 들어 있어요</Text>
              <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 }}>{groups.map((g) => (g.n ? <View key={g.label} style={{ flex: g.n, backgroundColor: g.c }} /> : null))}</View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>{groups.filter((g) => g.n).map((g) => (
                <View key={g.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: g.c }} /><Text style={X.small}>{g.label} {g.n}</Text></View>
              ))}</View>
            </View>

            {cautionsOf(rows).length > 0 && <View style={{ paddingTop: 40 }}><View style={{ paddingHorizontal: 20, gap: 18 }}><Text style={X.h2}>뭐랑 같이 먹으면 안 될까요?</Text><IngredientCautions rows={rows} /></View><CautionFoot all={[rows]} /></View>}
            {purposes.length > 0 && (
              <View style={{ paddingTop: 44, gap: 16 }}>
                <Text style={[X.h2, { paddingHorizontal: 20 }]}>어디에 관련된 성분일까요?</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10, alignItems: 'flex-end' }}>
                  {purposes.map(([k, v]) => {
                    const on = sel === k;
                    return (
                      <Pressable key={k} onPress={() => { setSel(on ? null : k); track('purpose_click', { product_id: id, purpose: k }); }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ width: 76, alignItems: 'center', gap: 8 }}>
                        <Text style={X.h3}>{v}</Text>
                        <View style={{ width: 44, height: 24 + (v / max) * 60, borderRadius: 22, backgroundColor: on ? A.fg : '#ffc0b1' }} />
                        <Text style={[X.cap, { textAlign: 'center' }, on && { color: D.ink, fontWeight: '600' }]} numberOfLines={2}>{k.replace('·', '·\u200b')}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            <View style={{ paddingTop: 44 }}>
              <Text style={[X.h2, { paddingHorizontal: 20, paddingBottom: 6 }]}>{sel ? `${sel} 관련 성분` : '전체 성분'} {shown.length}</Text>
              {shown.map((r) => {
                const pct = pctOf(r); const info = infoOf(r.ingredient); const key = r.ingredient + r.unit; const on = open === key; const up = upperOf(r);
                return (
                  <Pressable key={key} onPress={() => { setOpen(on ? null : key); if (!on) track('ingredient_open', { product_id: id, ingredient: r.ingredient }); }} accessibilityRole="button" accessibilityState={{ expanded: on }} style={s.ing}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                      <Text style={[X.h3, { flexShrink: 1 }]}>{r.ingredient}</Text>
                      <Text style={[X.body, { marginLeft: 'auto' }]}>{amt(r.amount, r.unit)}</Text>
                      <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={16} color={D.muted} style={{ alignSelf: 'center' }} />
                    </View>
                    {pct != null && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                        <View style={s.track}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(3, Math.min(100, pct))}%`, backgroundColor: pct >= 100 ? A.fg : '#ffc0b1' }} /></View>
                        <Text style={[X.cap, { minWidth: 96, textAlign: 'right' }]}>기준치의 {pct.toLocaleString('ko-KR')}%</Text>
                      </View>
                    )}
                    {isOver(r.amount, up) && <Text style={[X.small, { color: D.warn, fontWeight: '600', marginTop: 6 }]}>하루 상한 {amt(up!, r.unit)}을 넘어요. 드시기 전에 의사나 약사와 상의해 보세요.</Text>}
                    {on && (
                      <View style={{ paddingTop: 10, gap: 4 }}>
                        <Text style={X.small}>{info ? `${info.official}.` : '아직 설명을 준비하지 못했어요.'}</Text>
                        {pct != null && <Text style={X.small}>하루 기준치 {amt(r.daily_ref!, r.unit)}{up ? `, 하루 상한 ${amt(up, r.unit)}` : ''}</Text>}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
            <View style={{ paddingTop: 20, gap: 6 }}>
              <Note>성분별 설명은 그 성분에 대한 식약처 기능성 내용이고, 제품의 효과를 뜻하지 않아요. 기준치는 채워야 할 목표가 아니라 비교용 숫자예요.</Note>
              {rows.some((r) => r.source === 'dsld') && <Note>해외 제품은 미국 NIH 라벨 자료(DSLD) 기준이에요.</Note>}
            </View>
          </>
        )}
      </ScrollView>
      {rows.length > 0 && <View style={s.bar}><Button label="같이 먹는 영양제 더하기" onPress={() => { track('combo_start', { from: 'product', product_id: id }); go(`/find?with=${id}`); }} /></View>}
    </View>
  );
}

const s = StyleSheet.create({
  ing: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderColor: D.line },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: D.bg },
  bar: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, backgroundColor: D.white, borderTopWidth: 1, borderColor: D.line },
});
