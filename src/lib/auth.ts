import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, ready };
}

/** 로그인 없이 채팅을 쓰도록 익명 계정을 만들어 둠 (Supabase 익명 로그인) */
export async function ensureSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return anon.session;
}

/** 카카오 로그인. 익명으로 쓰던 중이면 같은 계정에 카카오를 연결해 채팅·장바구니 기록을 유지 */
export async function signInWithKakao(next: string) {
  const { data: cur } = await supabase.auth.getSession();
  const anonymous = !!cur.session?.user.is_anonymous;
  const web = Platform.OS === 'web';
  const redirectTo = web ? `${window.location.origin}${next}` : Linking.createURL(next);
  const opts = { redirectTo, skipBrowserRedirect: !web };
  const { data, error } = anonymous
    ? await supabase.auth.linkIdentity({ provider: 'kakao', options: opts })
    : await supabase.auth.signInWithOAuth({ provider: 'kakao', options: opts });
  if (web) {
    if (error) throw error;
    return;
  }
  if (error || !data.url) throw error ?? new Error('로그인 주소를 만들지 못했어요');
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type === 'success') {
    const code = new URL(res.url).searchParams.get('code');
    if (code) await supabase.auth.exchangeCodeForSession(code);
  }
}
