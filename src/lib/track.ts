import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

let sessionId: string | null = null;

export async function getSessionId() {
  if (sessionId) return sessionId;
  const saved = await AsyncStorage.getItem('kyk_session');
  sessionId = saved ?? `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  if (!saved) await AsyncStorage.setItem('kyk_session', sessionId);
  return sessionId;
}

let utmPromise: Promise<string | null> | null = null;

/** 광고 유입 경로(utm_source 등). 처음 들어온 주소에서 읽어 저장해 두고 이후 모든 기록에 붙인다 */
function getUtm() {
  utmPromise ??= (async () => {
    const search = typeof window !== 'undefined' ? (window.location?.search ?? '') : '';
    const found = [...new URLSearchParams(search)].filter(([k]) => k.startsWith('utm_'));
    if (!found.length) return AsyncStorage.getItem('kyk_utm');
    const utm = new URLSearchParams(found).toString().slice(0, 300);
    await AsyncStorage.setItem('kyk_utm', utm);
    return utm;
  })();
  return utmPromise;
}

/** LOG-01: 화면 진입·버튼 클릭 기록 (퍼널 계산용). 실패해도 화면은 계속 동작 */
export async function track(name: string, props: Record<string, unknown> = {}) {
  try {
    const utm = await getUtm();
    const { data } = await supabase.auth.getSession();
    await supabase.from('events').insert({
      session_id: await getSessionId(),
      user_id: data.session?.user.id ?? null,
      name,
      props,
      utm,
    });
  } catch {
    // 기록 실패는 무시
  }
}
