import { useEffect, useState } from 'react';
import { ING_INFO } from '@/data/ingredientInfo';
import { supabase } from './supabase';

export type Item = { id: number; list_no: number; brand: string; name: string; category: string | null; image_url: string | null; hasData: boolean };
export type Row = { ingredient: string; amount: number; unit: string; daily_ref: number | null; daily_upper: number | null; ref_note: string | null; source?: 'mfds' | 'dsld'; ref_kind?: 'nutrient' | 'range' };

/**
 * 성인 하루 상한섭취량. 2025 한국인 영양소 섭취기준(보건복지부) 요약표 기준.
 * 연령·성별로 다르면 가장 낮은 값(칼슘 2,000 / 몰리브덴 450)을 쓴다.
 * 비타민B6·E는 요약표에서 직접 읽지 못해 2025 기준을 옮긴 2차 자료로 확인했다. B6는 2025년에 100 → 50으로 내려갔다.
 * DB의 daily_upper 는 기능성 섭취 범위가 섞여 있어 쓰지 않는다. 형태마다 상한이 다른 나이아신·비타민A·엽산도 뺐다.
 */
const UPPER: Record<string, [number, string]> = {
  비타민D: [100, 'μg'], 비타민C: [2000, 'mg'], 비타민B6: [50, 'mg'], 비타민E: [540, 'mgα-TE'], 아연: [35, 'mg'], 셀렌: [400, 'μg'], 철: [45, 'mg'],
  칼슘: [2000, 'mg'], 마그네슘: [350, 'mg'], 구리: [10, 'mg'], 망간: [11, 'mg'], 요오드: [2400, 'μg'], 몰리브덴: [450, 'μg'],
};
export const upperOf = (r: Pick<Row, 'ingredient' | 'unit'>) => { const u = UPPER[r.ingredient]; return u && u[1] === r.unit ? u[0] : null; };
export const isOver = (total: number, upper: number | null) => upper != null && total > upper * 1.001;
/** 영양성분 기준치가 있는 것만 %로 비교한다 */
export const pctOf = (r: Row, amount = r.amount) =>
  r.daily_ref && r.ref_kind !== 'range' && r.ref_note?.startsWith('영양성분 기준치') ? Math.round((amount / r.daily_ref) * 100) : null;
export const infoOf = (name: string) => ING_INFO[name];

const n = (x: number) => (x >= 1000 ? Math.round(x) : x >= 100 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100).toLocaleString('ko-KR');
export const amt = (x: number, unit: string) => (unit === 'CFU' ? `${n(x / 1e8)}억 CFU` : `${n(x)}${unit.replace('mgα-TE', 'mg').replace('μgRAE', 'μg').replace('mgNE', 'mg')}`);

let cache: Promise<Item[]> | null = null;
export function loadItems() {
  cache ??= (async () => {
    const { data, error } = await supabase.from('products').select('id,list_no,brand,name,category,image_url,product_ingredients(count)').order('list_no');
    if (error) throw error;
    return (data as unknown as (Omit<Item, 'hasData'> & { product_ingredients: { count: number }[] })[]).map(({ product_ingredients: c, ...p }) => ({ ...p, hasData: (c?.[0]?.count ?? 0) > 0 }));
  })().catch((e) => {
    cache = null; // 다음에 다시 시도할 수 있게
    throw e;
  });
  return cache;
}
export function useItems() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    loadItems().then((x) => on && setItems(x)).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, []);
  return { items, failed };
}

export async function loadRows(id: number): Promise<Row[]> {
  const { data, error } = await supabase.rpc('product_ingredient_ref', { p_id: id });
  if (error) throw error;
  return ((data as Row[]) ?? []).filter((r) => r.amount > 0);
}

// 자모로 풀어 비교하면 '멀티비타미'까지만 쳐도 '멀티비타민'이 찾아진다
const norm = (s: string) => s.toLowerCase().replace(/[\s·&()\-_/]/g, '').normalize('NFD');
/** 한글을 치는 도중의 낱자(멀티ㅂ)는 빼고 찾는다 */
export const cleanQuery = (q: string) => q.replace(/[ㄱ-ㅎㅏ-ㅣ]+/g, '').trim();
function match(items: Item[], q: string) {
  const words = q.split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return [];
  const all = norm(q);
  return items
    .map((p) => ({ p, hay: norm(`${p.brand}${p.name}${p.category ?? ''}`) }))
    .filter(({ hay }) => hay.includes(all) || words.every((w) => hay.includes(w)))
    .sort((a, b) => Number(b.p.hasData) - Number(a.p.hasData))
    .map(({ p }) => p);
}
export function searchItems(items: Item[], raw: string) {
  const q = cleanQuery(raw);
  const found = match(items, q);
  if (found.length) return found;
  // '비타미'를 치는 도중의 '비탐'처럼 다음 글자의 첫소리가 받침에 붙은 순간
  const open = q.normalize('NFD').replace(/[\u11a8-\u11ff]$/, '').normalize('NFC');
  return open !== q ? match(items, open) : found;
}

export type Shared = { ingredient: string; unit: string; parts: { idx: number; amount: number }[]; total: number; row: Row; upper: number | null; shared: boolean; over: boolean; pct: number | null };
/** 두 제품 이상에 함께 든 성분(shared)과, 한 제품만으로 상한을 넘는 성분. 상한을 넘는 것 → 상한에 가까운 것 → 나머지 순 */
export function compare(all: (Row[] | null)[]): Shared[] {
  const m = new Map<string, Shared>();
  all.forEach((rows, idx) => rows?.forEach((r) => {
    const k = `${r.ingredient}|${r.unit}`;
    const s = m.get(k) ?? { ingredient: r.ingredient, unit: r.unit, parts: [], total: 0, row: r, upper: upperOf(r), shared: false, over: false, pct: null };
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

/**
 * 식약처 섭취 시 주의사항 (2026-12-27 확인).
 * 가르시니아: 재평가 결과로 다른 체지방 감소 원료와 함께 섭취하지 않도록 하고, 간 관련 문구를 추가했다.
 * 녹차추출물: '드물게 간에 해를 끼칠 수 있음' 추가 개정안이 나온 상태(아직 시행 전).
 */
const GARCINIA = 'HCA(가르시니아)';
const GREEN_TEA = ['카테킨', 'EGCG', '녹차추출물'];
const FAT = new Set([GARCINIA, ...GREEN_TEA, '후코잔틴', 'DamulinA']);
export function cautionsOf(rows: Row[]): string[] {
  const has = (n: string) => rows.some((r) => r.ingredient === n);
  const out: string[] = [];
  if (has(GARCINIA)) out.push('가르시니아는 드물게 간에 해를 끼칠 수 있어요. 드시는 동안 술을 피하고, 다른 체지방 감소 제품과 함께 드시지 마세요.');
  if (GREEN_TEA.some(has)) out.push('녹차추출물(카테킨)은 많이 먹으면 간에 부담이 될 수 있어요. 간 질환이 있거나 약을 드신다면 먼저 상담해 주세요.');
  return out;
}
/** 가르시니아 제품을 다른 체지방 감소 제품과 같이 고른 경우 */
export const isFatMix = (all: Row[][]) => all.filter((rows) => rows.some((r) => FAT.has(r.ingredient))).length > 1 && all.some((rows) => rows.some((r) => r.ingredient === GARCINIA));
