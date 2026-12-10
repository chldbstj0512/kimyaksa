import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';

type Cell = { product_id: number; ingredient: string; amount: number; unit: string };
type Ref = { name: string; unit: string; daily_ref: number | null; daily_upper: number | null };

const short = (s: string) => (s.length > 9 ? `${s.slice(0, 9)}…` : s);
const num = (n: number, unit: string) => (unit === 'CFU' ? `${Math.round(n / 1e8)}억` : `${Math.round(n * 10) / 10}`);

/** 화해식 성분 비교표: 장바구니 상품들의 성분을 나란히 + 합계가 하루 기준의 몇 %인지 */
export function CompareTable({ products }: { products: Product[] }) {
  const [cells, setCells] = useState<Cell[]>([]);
  const [refs, setRefs] = useState<Record<string, Ref>>({});
  const ids = products.map((p) => p.id).join(',');

  useEffect(() => {
    if (!ids) return;
    (async () => {
      const { data } = await supabase.from('product_ingredients').select('product_id,ingredient,amount,unit').in('product_id', ids.split(',').map(Number));
      const rows = (data as Cell[]) ?? [];
      setCells(rows);
      const names = [...new Set(rows.map((r) => r.ingredient))];
      if (!names.length) return;
      const { data: rf } = await supabase.from('ingredients').select('name,unit,daily_ref,daily_upper').in('name', names);
      setRefs(Object.fromEntries(((rf as Ref[]) ?? []).map((r) => [`${r.name}|${r.unit}`, r])));
    })();
  }, [ids]);

  const keys = [...new Set(cells.map((c) => `${c.ingredient}|${c.unit}`))];
  const rows = keys
    .map((k) => {
      const [ingredient, unit] = k.split('|');
      const per = products.map((p) => cells.find((c) => c.product_id === p.id && c.ingredient === ingredient && c.unit === unit)?.amount ?? null);
      const total = per.reduce<number>((n, v) => n + (v ?? 0), 0);
      const ref = refs[k];
      const pct = ref?.daily_ref ? Math.round((total / ref.daily_ref) * 100) : null;
      const over = ref?.daily_upper != null && total > ref.daily_upper;
      return { ingredient, unit, per, total, pct, over, shared: per.filter((v) => v != null).length > 1 };
    })
    .sort((a, b) => Number(b.over) - Number(a.over) || Number(b.shared) - Number(a.shared) || a.ingredient.localeCompare(b.ingredient));

  if (products.length < 2 || !rows.length) return null;

  return (
    <View style={{ padding: 16, gap: 8 }}>
      <Text style={T.h2}>성분 비교표</Text>
      <Text style={T.caption}>겹치는 성분이 위에 와요 · 합계는 하루 기준 대비 %</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          <View style={[s.row, s.head]}>
            <Text style={[s.c0, s.h]}>성분</Text>
            {products.map((p) => <Text key={p.id} style={[s.c, s.h]} numberOfLines={2}>{short(p.name)}</Text>)}
            <Text style={[s.c, s.h]}>합계</Text>
          </View>
          {rows.map((r) => (
            <View key={r.ingredient + r.unit} style={[s.row, r.shared && { backgroundColor: r.over ? C.redLight : '#fff8e6' }]}>
              <Text style={s.c0} numberOfLines={2}>{r.ingredient}</Text>
              {r.per.map((v, i) => <Text key={i} style={s.c}>{v == null ? '–' : num(v, r.unit)}</Text>)}
              <Text style={[s.c, { fontWeight: '800', color: r.over ? C.red : C.ink }]}>
                {num(r.total, r.unit)}
                {r.pct != null ? `\n${r.pct}%` : ''}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.line, paddingVertical: 8 },
  head: { backgroundColor: C.bg },
  h: { fontWeight: '700', color: C.sub, fontSize: 12 },
  c0: { width: 96, paddingHorizontal: 8, fontSize: 13, color: C.ink },
  c: { width: 84, paddingHorizontal: 6, fontSize: 13, color: C.ink, textAlign: 'right' },
});
