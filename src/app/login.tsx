import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Btn } from '@/components/ui';
import { signInWithKakao, useSession } from '@/lib/auth';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function Login() {
  const { next = '/chat' } = useLocalSearchParams<{ next?: string }>();
  const { session } = useSession();
  const [err, setErr] = useState('');

  useEffect(() => {
    if (session) router.replace(next as never);
  }, [session, next]);

  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'flex-end', gap: 12, backgroundColor: C.white }}>
      <Text style={T.title}>약사님 답변을 받으려면{'\n'}로그인이 필요해요</Text>
      <Text style={T.small}>평균 1시간 이내에 약사님이 답변해 주세요</Text>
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
