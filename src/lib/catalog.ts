import { useEffect, useState } from 'react';
import type { Group, Rule } from './cautions';
import { supabase } from './supabase';

export type Item = { id: number; list_no: number; brand: string; name: string; category: string | null; image_url: string | null; ings: string[]; hasData: boolean };
export type Theme = { slug: string; group_key: string; rule_id: string | null; home_title: string; home_cta: string; title: string; subtitle: string; excluded: number[] };
type Keyword = { keys: string[]; names: string[]; ingredients: string[]; note: string | null };
export type Catalog = { products: Item[]; chips: { label: string; query: string }[]; groups: Record<string, Group>; rules: Rule[]; themes: Theme[]; keywords: Keyword[] };

let cache: Promise<Catalog> | null = null;
/** 제품·주의 규칙·주제·검색어를 DB에서 한 번에 읽는다. 내용은 전부 DB에 있고 앱에는 없다 */
export function loadCatalog() {
  cache ??= (async () => {
    const { data, error } = await supabase.rpc('app_catalog');
    if (error) throw error;
    const c = data as Catalog;
    return { ...c, products: c.products.map((p) => ({ ...p, hasData: p.ings.length > 0 })) };
  })().catch((e) => {
    cache = null; // 다음에 다시 시도할 수 있게
    throw e;
  });
  return cache;
}
export function useCatalog() {
  const [cat, setCat] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    loadCatalog().then((x) => on && setCat(x)).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, []);
  return { cat, items: cat?.products ?? null, failed };
}

// 자모로 풀어 비교하면 '멀티비타미'까지만 쳐도 '멀티비타민'이 찾아진다
const norm = (s: string) => s.toLowerCase().replace(/[\s·&()\-_/]/g, '').normalize('NFD');
/** 한글을 치는 도중의 낱자(멀티ㅂ)는 빼고 찾는다 */
export const cleanQuery = (q: string) => q.replace(/[ㄱ-ㅎㅏ-ㅣ]+/g, '').trim();
const byData = (a: Item, b: Item) => Number(b.hasData) - Number(a.hasData);

function byName(items: Item[], q: string) {
  const words = q.split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return [];
  const all = norm(q);
  return items
    .map((p) => ({ p, hay: norm(`${p.brand}${p.name}${p.category ?? ''}`) }))
    .filter(({ hay }) => hay.includes(all) || words.every((w) => hay.includes(w)))
    .map(({ p }) => p)
    .sort(byData);
}
/** 이름이 맞는 제품을 먼저, 그다음 검색어 연결표(예: 탈모 → 비오틴)로 찾은 제품 */
export function searchItems(cat: Pick<Catalog, 'products' | 'keywords'>, raw: string): { list: Item[]; note: string | null } {
  const q = cleanQuery(raw);
  if (!q) return { list: [], note: null };
  let direct = byName(cat.products, q);
  const k = norm(q);
  const rule = cat.keywords.find((r) => r.keys.some((x) => norm(x) === k));
  if (!direct.length && !rule) {
    // '비타미'를 치는 도중의 '비탐'처럼 다음 글자의 첫소리가 받침에 붙은 순간
    const open = q.normalize('NFD').replace(/[\u11a8-\u11ff]$/, '').normalize('NFC');
    if (open !== q) direct = byName(cat.products, open);
  }
  if (!rule) return { list: direct, note: null };
  const seen = new Set(direct.map((p) => p.id));
  const names = rule.names.map(norm);
  const rest = cat.products.filter((p) => !seen.has(p.id));
  const named = rest.filter((p) => names.some((n) => norm(`${p.brand}${p.name}`).includes(n))).sort(byData);
  const contains = rest.filter((p) => !named.includes(p) && p.ings.some((i) => rule.ingredients.some((x) => i === x || i.startsWith(`${x}(`) || i.startsWith(`${x}-`))));
  return { list: [...direct, ...named, ...contains], note: rule.note };
}
