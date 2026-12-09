# 김약사 v1.0 (웹 + 앱, Expo)

영양제 겹침 확인 + 약사 상담 + 사전주문 테스트. 화면 흐름은 Figma `김약사 · v1.0 최종` 페이지 기준.

- 웹: `npx expo start --web` / 배포: Vercel (`vercel.json`)
- 앱: `npx expo start` → Expo Go
- 환경변수: `.env.example` 참고 (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` = publishable key)
- DB: Supabase `kimyaksa` (ERD는 노션 「데이터」 페이지). 겹침 계산은 DB 함수 `check_overlap`
- 약사 콘솔: `/admin` (profiles.role = 'pharmacist')
