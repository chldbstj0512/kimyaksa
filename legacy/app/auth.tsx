import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Btn } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

// 카카오 로그인 후 돌아오는 곳: 세션이 잡히면 원래 가려던 화면으로
export default function AuthCallback() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let done = false;
    const go = async () => {
      if (done) return;
      done = true;
      const next = (await AsyncStorage.getItem('kyk_next')) ?? '/';
      await AsyncStorage.removeItem('kyk_next');
      track('login_done', { next });
      router.replace(next as never);
    };
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s && !s.user.is_anonymous) go();
    });
    supabase.auth.getSession().then(({ data: d }) => {
      if (d.session && !d.session.user.is_anonymous) go();
    });
    const t = setTimeout(() => !done && setFailed(true), 8000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: C.white }}>
      {failed ? (
        <>
          <Text style={T.h2}>로그인을 마치지 못했어요</Text>
          <Btn label="장바구니로 돌아가기" onPress={() => router.replace('/cart')} />
        </>
      ) : (
        <>
          <ActivityIndicator color={C.green} />
          <Text style={T.small}>로그인하는 중이에요</Text>
        </>
      )}
    </View>
  );
}
