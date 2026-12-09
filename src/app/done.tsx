import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomBar, Btn } from '@/components/ui';
import { signInWithKakao, useSession } from '@/lib/auth';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function Done() {
  const { session } = useSession();
  useEffect(() => {
    track('view_preopen_notice');
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <View style={s.body}>
        <Text style={s.pill}>한 달 안에 정식 오픈</Text>
        <Text style={[T.title, { fontSize: 26, textAlign: 'center' }]}>오픈 준비 중이에요</Text>
        <Text style={[T.small, { textAlign: 'center' }]}>곧 정식 오픈하는 김약사를 먼저 찾아 주셔서 감사해요.</Text>
        <View style={s.coupon}>
          <Text style={{ color: '#d9f3ea', fontSize: 14, fontWeight: '500' }}>지금 사지 말고, 오픈 날 더 싸게</Text>
          <Text style={{ color: C.white, fontSize: 40, fontWeight: '700' }}>10,000원 <Text style={{ fontSize: 16 }}>할인 쿠폰</Text></Text>
          <Text style={{ color: C.greenLight, fontSize: 13 }}>담아 두신 상품에 오픈 날 바로 쓸 수 있어요</Text>
        </View>
        {session ? (
          <Text style={[T.small, { textAlign: 'center' }]}>쿠폰이 저장됐어요. 주문하신 조합이 괜찮은지 약사님께 무료로 물어보세요.</Text>
        ) : (
          <Text style={[T.small, { textAlign: 'center' }]}>카카오로 로그인하면 쿠폰을 받고, 약사님께 이 조합을 물어볼 수 있어요.</Text>
        )}
      </View>
      <BottomBar>
        {session ? (
          <>
            <Btn label="이 조합, 약사님께 물어보기" onPress={() => { track('ask_pharmacist_click'); router.push('/chat'); }} />
            <Btn label="마이에서 쿠폰 보기" kind="outline" onPress={() => router.replace('/my')} />
          </>
        ) : (
          <Btn label="카카오로 쿠폰 받기" kind="kakao" onPress={() => { track('coupon_login_click'); signInWithKakao('/done'); }} />
        )}
        <Btn label="홈으로 가기" kind="ghost" onPress={() => router.replace('/')} />
      </BottomBar>
    </View>
  );
}

const s = StyleSheet.create({
  body: { flex: 1, padding: 20, paddingTop: 48, gap: 16, alignItems: 'center' },
  pill: { backgroundColor: C.greenLight, color: C.greenDark, fontWeight: '700', fontSize: 13, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  coupon: { alignSelf: 'stretch', backgroundColor: C.greenDark, borderRadius: 20, padding: 22, gap: 6 },
});
