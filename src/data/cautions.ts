/**
 * 성분 주의 규칙표. 새 주의는 여기에 한 줄 추가하면 제품 화면·조합 결과·출처에 모두 반영된다. (화면 코드는 고치지 않는다)
 * 규칙: 공식 자료로 확인한 것만 넣고 sources 에 문서 이름과 날짜를 적는다. 예고 단계면 risk 에 그렇게 쓴다.
 */
export type Group = { label: string; sameReason: string; ingredients: string[] };
export type Rule = {
  name: string;
  /** product_ingredients.ingredient 값. 하나라도 들어 있으면 적용 */
  match: string[];
  risk: string;
  /** 같이 먹지 않을 성분군(GROUPS 의 키). 다른 제품에 들어 있으면 조합 경고가 뜬다 */
  avoidGroups: string[];
  /** 제품이 아닌 것(술 등) */
  avoidOthers?: string[];
  sources: string[];
};

export const GROUPS: Record<string, Group> = {
  diet: { label: '다른 다이어트 보조제', sameReason: '다이어트 성분이 들어 있어요', ingredients: ['HCA(가르시니아)', '카테킨', 'EGCG', '녹차추출물', '후코잔틴', 'DamulinA'] },
};

export const RULES: Rule[] = [
  {
    name: '가르시니아', match: ['HCA(가르시니아)'], risk: '드물게 간에 해를 끼칠 수 있어요', avoidGroups: ['diet'], avoidOthers: ['술'],
    sources: ['식품의약품안전처, 2024년 건강기능식품 기능성 원료 재평가 결과 (2025.1.7)', '식품의약품안전처, 가르시니아캄보지아 추출물 이상사례 제품 회수 발표 (2025.9)'],
  },
  {
    name: '카테킨(녹차추출물)', match: ['카테킨', 'EGCG', '녹차추출물'], risk: '드물게 간에 해를 끼칠 수 있다는 주의가 예고됐어요', avoidGroups: ['diet'],
    sources: ['식품의약품안전처, 「건강기능식품의 기준 및 규격」 개정안 행정예고 (2026.10.23)'],
  },
];
