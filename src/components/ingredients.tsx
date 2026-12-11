import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RefRow } from '@/components/ui';
import { ING_INFO, PURPOSES, type Purpose } from '@/data/ingredientInfo';
import { C, T } from '@/lib/theme';

type Status = 'ok' | 'low' | 'near' | 'over' | 'none';
const ST: Record<Status, { label: string; fg: string; bg: string; dot: string }> = {
  ok: { label: '적정', fg: C.greenDark, bg: C.greenLight, dot: C.green },
  low: { label: '기준 이하', fg: '#5c8f7b', bg: '#eef6f2', dot: '#7fbfa5' },
  near: { label: '상한 근처', fg: '#9a6b00', bg: '#fff4d6', dot: '#e0a100' },
  over: { label: '상한 초과', fg: '#b4401f', bg: C.redLight, dot: C.red },
  none: { label: '개별 인정', fg: C.muted, bg: C.bg, dot: '#c4ccc8' },
};
const BAR: Record<Status, string> = { ok: C.green, low: '#bfe8d8', near: '#e0a100', over: C.red, none: '#d5dbd8' };

// 하루 기준치의 30% 미만이면 '기준 이하', 상한의 80% 이상이면 '상한 근처' (임시 기준, 약사 검수 대상)
function statusOf(r: RefRow): Status {
  if (!r.daily_ref) return 'none';
  if (r.ref_kind === 'range') {
    // 기능성 원료: 식약처 고시 1일 섭취량 범위 기준
    if (r.daily_upper != null && r.amount > r.daily_upper * 1.001) return 'over';
    if (r.amount < r.daily_ref * 0.999) return 'low';
    return 'ok';
  }
  if (r.daily_upper != null && r.amount > r.daily_upper) return 'over';
  if (r.daily_upper != null && r.amount >= r.daily_upper * 0.8) return 'near';
  if (r.amount < r.daily_ref * 0.3) return 'low';
  return 'ok';
}

const fmt = (n: number, unit: string) => (unit === 'CFU' ? `${(n / 1e8).toLocaleString('ko-KR')}억 CFU` : `${n.toLocaleString('ko-KR')}${unit}`);
const ORDER: Record<Status, number> = { over: 0, near: 1, ok: 2, low: 3, none: 4 };

export function IngredientPanel({ rows, shared, onShared }: { rows: RefRow[]; shared: string[]; onShared?: () => void }) {
  const list = useMemo(() => rows.map((r) => ({ r, st: statusOf(r), info: ING_INFO[r.ingredient] })), [rows]);
  const count = (s: Status[]) => list.filter((x) => s.includes(x.st)).length;
  const groups = useMemo(() => {
    const m = new Map<Purpose, typeof list>();
    for (const x of list) for (const p of x.info?.purposes ?? []) m.set(p, [...(m.get(p) ?? []), x]);
    return PURPOSES.filter((p) => m.has(p)).map((p) => ({ p, items: m.get(p)! }));
  }, [list]);
  const [sel, setSel] = useState<Purpose | null>(null);
  const [moreGroup, setMoreGroup] = useState(false);
  const [all, setAll] = useState(false);
  const cur = groups.find((g) => g.p === sel) ?? groups[0];
  const sorted = [...list].sort((a, b) => ORDER[a.st] - ORDER[b.st]);
  const shown = all ? sorted : sorted.slice(0, 5);

  if (!rows.length) return <Text style={[T.small, { padding: 20 }]}>성분 정보를 준비 중이에요.</Text>;

  return (
    <View style={{ padding: 20, gap: 32 }}>
      {/* 성분 한눈에 */}
      <View style={{ gap: 12 }}>
        <Text style={s.h}>성분 한눈에</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {(['ok', 'low', 'near', 'none'] as Status[]).map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={[s.dot, { backgroundColor: k === 'near' ? C.red : BAR[k] }]} />
              <Text style={s.legend}>{k === 'near' ? '상한 주의' : k === 'ok' ? '적정·권장 범위' : ST[k].label}</Text>
            </View>
          ))}
        </View>
        <View style={s.stack}>
          {(['ok', 'low', 'near', 'none'] as Status[]).map((k) => {
            const n = k === 'near' ? count(['near', 'over']) : count([k]);
            return n ? <View key={k} style={{ flex: n, backgroundColor: k === 'near' ? C.red : BAR[k] }} /> : null;
          })}
        </View>
        <View style={{ gap: 10, paddingTop: 4 }}>
          <Row a="전체 성분" b={`${list.length}개`} />
          <Row a="상한 주의 성분" b={`${count(['near', 'over'])}개`} color={count(['near', 'over']) ? C.red : C.muted} />
          {shared.length > 0 && <Row a="내 장바구니와 겹치는 성분" b={`${shared.length}개 ›`} color={C.red} onPress={onShared} />}
          <Row a="식약처 기능성 인정 성분" b={`${list.filter((x) => x.info).length}개`} />
        </View>
      </View>

      {/* 어디에 좋을까? */}
      {groups.length > 0 && cur && (
        <View style={{ gap: 12 }}>
          <View style={s.between}>
            <Text style={s.h}>어디에 좋을까?</Text>
            <Text style={T.caption}>목적별 성분</Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {groups.map((g) => {
              const on = g.p === cur.p;
              return (
                <Pressable key={g.p} onPress={() => { setSel(g.p); setMoreGroup(false); }} style={[s.tile, on && { backgroundColor: C.green }]} accessibilityRole="button">
                  <Text style={[s.tileN, on && { color: C.white }]}>{g.items.length}개</Text>
                  <Text style={[s.tileL, on && { color: C.greenLight }]} numberOfLines={1}>{g.p}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={s.detail}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: C.greenDark, marginBottom: 4 }}>{cur.p}에 좋은 성분 {cur.items.length}개</Text>
            {(moreGroup ? cur.items : cur.items.slice(0, 4)).map((x, i, arr) => (
              <View key={x.r.ingredient} style={[{ paddingVertical: 12, gap: 2 }, i < arr.length - 1 && { borderBottomWidth: 1, borderColor: '#cfe9de' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{x.r.ingredient}</Text>
                  <Text style={T.caption}>{fmt(x.r.amount, x.r.unit)}</Text>
                </View>
                <Text style={s.desc} numberOfLines={1}>{x.info?.desc}</Text>
              </View>
            ))}
            {cur.items.length > 4 && !moreGroup && (
              <Text onPress={() => setMoreGroup(true)} style={s.more}>{cur.items.length - 4}개 더 보기 ›</Text>
            )}
          </View>
          <Text style={T.caption}>식약처가 인정한 성분별 기능성 내용이에요. 성분이 들어 있다고 제품의 효과가 보장되지는 않아요.</Text>
        </View>
      )}

      {/* 성분별 적정량 */}
      <View style={{ gap: 14 }}>
        <Text style={s.h}>성분별 적정량</Text>
        <View style={s.note}>
          <Text style={{ fontSize: 13, color: C.sub, lineHeight: 20 }}>식사로도 섭취하니 100%를 채울 필요는 없어요. 상한을 넘지 않는 게 더 중요해요.</Text>
        </View>
        {shown.map((x) => <Gauge key={x.r.ingredient + x.r.unit} r={x.r} st={x.st} desc={x.info?.desc} />)}
        {rows.some((r) => r.source === 'dsld') && <Text style={T.caption}>해외 제품은 미국 NIH 영양제 라벨 DB(DSLD) 기준이에요.</Text>}
        {sorted.length > 5 && (
          <Text onPress={() => setAll(!all)} style={s.more}>{all ? '접기' : `전체 ${sorted.length}개 성분 보기 ›`}</Text>
        )}
      </View>
    </View>
  );
}

function Row({ a, b, color = C.ink, onPress }: { a: string; b: string; color?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={s.between}>
      <Text style={{ fontSize: 15, color: color === C.muted ? C.muted : C.ink }}>{a}</Text>
      <Text style={{ fontSize: 15, fontWeight: '700', color }}>{b}</Text>
    </Pressable>
  );
}

function Gauge({ r, st, desc }: { r: RefRow; st: Status; desc?: string }) {
  const meta = ST[st];
  const isRange = r.ref_kind === 'range';
  const label = isRange ? ({ ok: '권장 범위', low: '범위보다 적음', over: '범위 초과', near: '권장 범위', none: '개별 인정' } as Record<Status, string>)[st] : null;
  const ref = r.daily_ref;
  const up = r.daily_upper;
  // 눈금: 상한이 있으면 상한의 1.15배, 없으면 기준치의 3배(또는 함량)까지
  const max = ref ? (isRange ? Math.max((up ?? ref) * 1.35, r.amount * 1.1) : Math.max(up ? up * 1.15 : ref * 3, r.amount * 1.1)) : 0;
  const z0 = ref ? (isRange ? ref : ref * 0.3) / max : 0;
  const z1 = ref ? Math.max(up ? up / max : 1, z0 + 0.04) : 0;
  const pos = ref ? Math.min(r.amount / max, 1) : 0;
  return (
    <View style={{ gap: 8, paddingBottom: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={s.between}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }} numberOfLines={1}>{r.ingredient}</Text>
          <Text style={T.small}>{fmt(r.amount, r.unit)}</Text>
        </View>
        <View style={[s.chip, { backgroundColor: meta.bg }]}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: meta.fg }}>{label ?? (ref && !up && st === 'ok' ? '적정 · 상한 없음' : meta.label)}</Text>
        </View>
      </View>
      {ref ? (
        <>
          <View style={s.track}>
            <View style={s.base} />
            <View style={[s.zone, { left: `${z0 * 100}%`, width: `${(z1 - z0) * 100}%` }]} />
            <View style={[s.pin, { left: `${pos * 100}%`, backgroundColor: meta.dot }]} />
          </View>
          <View style={s.between}>
            <Text style={s.tick}>적음</Text>
            <Text style={[s.tick, { color: C.greenDark, fontWeight: '600' }]}>{isRange ? `권장 ${fmt(ref, r.unit)}${up && up !== ref ? `~${fmt(up, r.unit)}` : ''}` : '적정 구간'}</Text>
            <Text style={s.tick}>{isRange ? '최대' : up ? '상한' : '상한 없음'}</Text>
          </View>
        </>
      ) : (
        <Text style={T.caption}>식약처가 이 제품 원료에 따로 인정한 섭취량대로 들어 있어요.</Text>
      )}
      {desc ? <Text style={s.desc} numberOfLines={1}>{desc}</Text> : null}
      {r.form ? <Text style={s.form} numberOfLines={1}>원료 · {r.form}</Text> : null}
      {st === 'over' && up ? <Text style={{ color: C.red, fontSize: 12, fontWeight: '700' }}>하루 상한({fmt(up, r.unit)})을 넘어요</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  h: { fontSize: 20, fontWeight: '700', color: C.ink },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  legend: { fontSize: 12, fontWeight: '500', color: C.sub },
  dot: { width: 9, height: 9, borderRadius: 5 },
  stack: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: C.bg },
  tile: { width: '31.5%', backgroundColor: C.bg, borderRadius: 14, paddingVertical: 12, alignItems: 'center', gap: 2 },
  tileN: { fontSize: 18, fontWeight: '700', color: C.ink },
  tileL: { fontSize: 13, fontWeight: '500', color: C.sub },
  detail: { backgroundColor: C.greenLight, borderRadius: 14, padding: 16 },
  desc: { fontSize: 14, color: '#2f3a35', lineHeight: 21 },
  form: { fontSize: 12, color: C.muted },
  more: { fontSize: 14, fontWeight: '700', color: C.greenDark, paddingTop: 6 },
  note: { backgroundColor: C.bg, borderRadius: 10, padding: 12 },
  chip: { borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9 },
  track: { height: 12, justifyContent: 'center' },
  base: { position: 'absolute', left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: C.bg },
  zone: { position: 'absolute', height: 6, borderRadius: 3, backgroundColor: '#9ddcc4' },
  pin: { position: 'absolute', width: 12, height: 12, borderRadius: 6, marginLeft: -6, borderWidth: 2, borderColor: C.white },
  tick: { fontSize: 11, color: C.muted },
});
