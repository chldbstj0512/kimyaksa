import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Btn } from '@/components/ui';
import { signInWithKakao, useSession } from '@/lib/auth';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function Login() {
  const { next = '/my' } = useLocalSearchParams<{ next?: string }>();
  const { session } = useSession();
  const [err, setErr] = useState('');

  useEffect(() => {
    if (session) router.replace(next as never);
  }, [session, next]);

  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'flex-end', gap: 12, backgroundColor: C.white }}>
      <Text style={T.title}>로그인하고{'\n'}오픈 쿠폰을 받아 두세요</Text>
      <Text style={T.small}>좋아요한 상품과 쿠폰이 저장돼요</Text>
      {!!err && <Text style={{ color: C.red }}>{err}</Text>}
      <Btn
        label="카카오로 계속하기"
        kind="kakao"
        style={{ marginTop: 12 }}
        onPress={async () => {
          track('login_click', { next });
          try {
            await signInWithKakao(next);
          } catch {
            setErr('로그인에 실패했어요. 잠시 후 다시 해 주세요.');
          }
        }}
      />
    </View>
  );
}
