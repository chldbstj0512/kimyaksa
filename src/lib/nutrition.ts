import { supabase } from './supabase';

export type Row = { product_id: number; ingredient: string; amount: number; unit: string; unit_label: string; unit_divisor: number; daily_ref: number | null; show_pct: boolean; upper: number | null; upper_source: string | null; official: string | null; purposes: string[]; source: 'mfds' | 'dsld' };

/** 고른 제품들의 성분·기준치·상한을 고른 순서대로 */
export async function loadFacts(ids: number[]): Promise<Row[][]> {
  const { data, error } = await supabase.rpc('product_facts', { p_ids: ids });
  if (error) throw error;
  return ids.map((id) => (data as Row[]).filter((r) => r.product_id === id));
}
/** DB에서 비교 가능하다고 표시한 성분만 %로 보여준다 */
export const pctOf = (r: Row, amount = r.amount) => (r.show_pct && r.daily_ref ? Math.round((amount / r.daily_ref) * 100) : null);
export const isOver = (total: number, upper: number | null) => upper != null && total > upper * 1.001;

const n = (x: number) => (x >= 1000 ? Math.round(x) : x >= 100 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100).toLocaleString('ko-KR');
export const amt = (x: number, r: Pick<Row, 'unit_label' | 'unit_divisor'>) => `${n(x / r.unit_divisor)}${r.unit_label}`;

export type Shared = { ingredient: string; unit: string; parts: { idx: number; amount: number }[]; total: number; row: Row; upper: number | null; shared: boolean; over: boolean; pct: number | null };
/** 두 제품 이상에 함께 든 성분(shared)과, 한 제품만으로 상한을 넘는 성분. 상한을 넘는 것 → 가까운 것 → 나머지 순 */
export function compare(all: Row[][]): Shared[] {
  const m = new Map<string, Shared>();
  all.forEach((rows, idx) => rows.forEach((r) => {
    const k = `${r.ingredient}|${r.unit}`;
    const s = m.get(k) ?? { ingredient: r.ingredient, unit: r.unit, parts: [], total: 0, row: r, upper: r.upper, shared: false, over: false, pct: null };
    s.parts.push({ idx, amount: r.amount });
    s.total += r.amount;
    m.set(k, s);
  }));
  const load = (s: Shared) => (s.upper ? s.total / s.upper : 0);
  return [...m.values()]
    .map((s) => ({ ...s, shared: new Set(s.parts.map((p) => p.idx)).size > 1, over: isOver(s.total, s.upper), pct: pctOf(s.row, s.total) }))
    .filter((s) => s.shared || s.over)
    .sort((a, b) => load(b) - load(a));
}
