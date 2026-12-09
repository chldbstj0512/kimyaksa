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

/** LOG-01: 화면 진입·버튼 클릭 기록 (퍼널 계산용). 실패해도 화면은 계속 동작 */
export async function track(name: string, props: Record<string, unknown> = {}) {
  try {
    const { data } = await supabase.auth.getSession();
    await supabase.from('events').insert({
      session_id: await getSessionId(),
      user_id: data.session?.user.id ?? null,
      name,
      props,
    });
  } catch {
    // 기록 실패는 무시
  }
}
