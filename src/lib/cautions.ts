/** 주의 규칙 엔진. 성분 이름이나 문구는 하나도 모르고, DB의 caution_rules·ingredient_groups 를 받아 계산만 한다. */
export type Group = { label: string; same_reason: string; /** 성분 → 쉬운 이름 */ members: Record<string, string> };
export type Rule = { id: string; name: string; short_name: string; name_keywords: string[]; risk: string; ingredients: string[]; avoid_groups: string[]; avoid_others: string[]; sources: string[] };
export type Rulebook = { rules: Rule[]; groups: Record<string, Group> };
export type Caution = { name: string; risk: string; list: { ok: boolean; what: string }[]; sources: string[] };
export type Conflict = { products: number[]; reason: string };

const hasAny = (ings: string[], names: string[]) => ings.some((x) => names.includes(x));

/** 한 제품에 적용되는 주의 */
export function cautionsOf(ings: string[], { rules, groups }: Rulebook): Caution[] {
  return rules.filter((r) => hasAny(ings, r.ingredients)).map((r) => ({
    name: r.name, risk: r.risk, sources: r.sources,
    list: [...r.avoid_groups.map((g) => groups[g].label), ...r.avoid_others].map((what) => ({ ok: false, what })).concat({ ok: true, what: '그 밖의 일반 영양제' }),
  }));
}
/** 규칙에 걸리는 제품끼리의 충돌. products 는 고른 순서(0부터) */
export function findConflict(all: string[][], { rules, groups }: Rulebook): Conflict | null {
  for (const r of rules) {
    for (const key of r.avoid_groups) {
      const g = groups[key];
      const members = Object.keys(g.members);
      const owners = all.flatMap((ings, i) => (hasAny(ings, r.ingredients) ? [i] : []));
      const others = all.flatMap((ings, i) => (hasAny(ings, members) ? [i] : []));
      // 규칙 주인과 상대가 서로 다른 제품이어야 충돌이다
      if (!owners.some((o) => others.some((x) => x !== o))) continue;
      const products = [...new Set([...owners, ...others])].sort((a, b) => a - b);
      const same = products.every((i) => others.includes(i));
      return { products, reason: same ? `${products.length === 2 ? '둘 다' : '모두'} ${g.same_reason}.` : `${r.name}: ${g.label} 같이 먹지 않기.` };
    }
  }
  return null;
}
/** 성분군에 속한 원료의 쉬운 이름 (예: 가르시니아, 카테킨) */
export const groupNames = (ings: string[], g: Group) => [...new Set(ings.flatMap((x) => g.members[x] ?? []))];
/** 제품 이름만 봐서는 그 원료가 들었는지 알 수 없는 경우 */
export const isHidden = (name: string, r: Rule) => !r.name_keywords.some((k) => name.toLowerCase().includes(k.toLowerCase()));
