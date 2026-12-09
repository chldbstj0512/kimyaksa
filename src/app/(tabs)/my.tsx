import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Btn } from '@/components/ui';
import { useSession } from '@/lib/auth';
import { supabase, won } from '@/lib/supabase';
import { C, T } from '@/lib/theme';

export default function My() {
  const { session } = useSession();
  const [profile, setProfile] = useState<{ name: string | null; role: string } | null>(null);
  const [coupon, setCoupon] = useState(0);
  const [likes, setLikes] = useState(0);
  const [convs, setConvs] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      const uid = session.user.id;
      supabase.from('profiles').select('name,role').eq('id', uid).single().then(({ data }) => setProfile(data));
      supabase.from('coupons').select('amount').eq('user_id', uid).eq('status', 'issued').then(({ data }) => setCoupon((data ?? []).reduce((n, c) => n + c.amount, 0)));
      supabase.from('likes').select('product_id', { count: 'exact', head: true }).eq('user_id', uid).then(({ count }) => setLikes(count ?? 0));
      supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('user_id', uid).then(({ count }) => setConvs(count ?? 0));
    }, [session]),
  );

  if (!session)
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 12 }}>
        <Text style={T.h2}>로그인하고 오픈 쿠폰을 받아 두세요</Text>
        <Btn label="카카오로 로그인" kind="kakao" onPress={() => router.push({ pathname: '/login', params: { next: '/my' } })} />
      </View>
    );

  const rows: [string, string, () => void][] = [
    ['약사 대화', `${convs}건 ›`, () => router.push('/chat')],
    ['오픈 알림', '카카오톡으로 받기', () => {}],
  ];
  if (profile?.role === 'pharmacist') rows.unshift(['약사 콘솔', '답변하러 가기 ›', () => router.push('/admin')]);

  return (
    <ScrollView>
      <View style={{ padding: 20, gap: 4 }}>
        <Text style={T.title}>{profile?.name ?? '고객'}님</Text>
        <Text style={T.caption}>카카오 계정으로 로그인됨</Text>
      </View>
      <View style={s.stats}>
        {[['오픈 쿠폰', won(coupon)], ['약사 답변', `${convs}건`], ['좋아요', `${likes}개`]].map(([a, b]) => (
          <View key={a} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Text style={T.caption}>{a}</Text>
            <Text style={T.h2}>{b}</Text>
          </View>
        ))}
      </View>
      {rows.map(([a, b, go]) => (
        <Pressable key={a} onPress={go} style={s.row}>
          <Text style={T.body}>{a}</Text>
          <Text style={T.small}>{b}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => supabase.auth.signOut()} style={s.row}><Text style={[T.body, { color: C.muted }]}>로그아웃</Text></Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', marginHorizontal: 16, padding: 16, borderRadius: 14, backgroundColor: C.bg },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 18, borderBottomWidth: 1, borderColor: C.line },
});
