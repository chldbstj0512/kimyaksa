import { GROUPS, RULES, type Group, type Rule } from '../data/cautions';

type Has = { ingredient: string }[];
const hasAny = (rows: Has, names: string[]) => rows.some((r) => names.includes(r.ingredient));

export type Caution = { name: string; risk: string; list: { ok: boolean; what: string }[]; sources: string[] };

/** 한 제품에 적용되는 주의. 어떤 성분인지는 규칙표만 안다 */
export function cautionsOf(rows: Has, rules: Rule[] = RULES, groups: Record<string, Group> = GROUPS): Caution[] {
  return rules.filter((r) => hasAny(rows, r.match)).map((r) => ({
    name: r.name, risk: r.risk, sources: r.sources,
    list: [
      ...[...r.avoidGroups.map((g) => groups[g].label), ...(r.avoidOthers ?? [])].map((what) => ({ ok: false, what })),
      { ok: true, what: '그 밖의 일반 영양제' },
    ],
  }));
}

export type Conflict = { products: number[]; reason: string };
/** 규칙에 걸리는 제품끼리의 충돌. products 는 고른 순서(0부터) */
export function findConflict(all: Has[], rules: Rule[] = RULES, groups: Record<string, Group> = GROUPS): Conflict | null {
  for (const r of rules) {
    for (const key of r.avoidGroups) {
      const g = groups[key];
      const owners = all.flatMap((rows, i) => (hasAny(rows, r.match) ? [i] : []));
      const others = all.flatMap((rows, i) => (hasAny(rows, g.ingredients) ? [i] : []));
      const products = [...new Set([...owners, ...others])].sort((a, b) => a - b);
      // 규칙 주인과 상대가 서로 다른 제품이어야 충돌이다
      if (!owners.some((o) => others.some((x) => x !== o))) continue;
      const same = products.every((i) => others.includes(i));
      return { products, reason: same ? `${products.length === 2 ? '둘 다' : '모두'} ${g.sameReason}.` : `${r.name}: ${g.label}와 같이 먹지 않기.` };
    }
  }
  return null;
}
