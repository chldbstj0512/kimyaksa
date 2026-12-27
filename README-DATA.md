# 두알 데이터 구조

화면 코드에는 성분·제품·주의 문구가 없다. 전부 Supabase 표에서 읽는다.

| 바꾸고 싶은 것 | 표 |
|---|---|
| 성분 주의 추가·수정 (✕ 목록, 위험 문구) | `caution_rules` |
| 같이 먹지 않을 성분 묶음 | `ingredient_groups`, `ingredient_group_members` |
| 근거 자료 | `sources` |
| 하루 상한 | `ingredient_limits` |
| 성분 설명·관련 분야·숨김 | `ingredient_info` |
| 기준치 %로 비교할지 | `ingredients.show_pct` |
| 단위 표기 | `units` |
| 주제별 고르기 화면과 홈 카드 | `themes` |
| 홈 검색 칩 | `home_chips` |
| 검색어 연결 (탈모 → 비오틴) | `search_keywords` |
| 제품 숨기기 | `products.listed` |

- 앱은 `app_catalog()` 한 번, 제품을 고르면 `product_facts(ids)` 한 번만 부른다.
- 없는 성분·근거·성분군을 `caution_rules` 에 넣으면 저장이 거부된다.
- 공식 자료로 확인한 주의만 넣는다.
