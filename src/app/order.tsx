import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomBar, Btn, OpenBanner } from '@/components/ui';
import { signInWithKakao, useSession } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { priceOf, supabase, won } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { getSessionId, track } from '@/lib/track';

export default function Order() {
  const cart = useCart();
  const { session } = useSession();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [addr, setAddr] = useState('');
  const total = cart.items.reduce((n, x) => n + (priceOf(x.product) ?? 0) * x.qty, 0);
  const count = cart.items.reduce((n, x) => n + x.qty, 0);

  useEffect(() => {
    track('view_order', { total });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { pay: resume } = useLocalSearchParams<{ pay?: string }>();
  const loggedIn = !!session && !session.user.is_anonymous;

  // 핵심 지표: 결제 버튼 클릭 = 사전주문 1건 (실제 결제 없음)
  const record = async () => {
    await supabase.from('preorders').insert({
      user_id: session?.user.id ?? null,
      session_id: await getSessionId(),
      total,
      items: cart.items.map((x) => ({ product_id: x.product.id, qty: x.qty, price: priceOf(x.product) })),
      source: 'v1.0',
    });
    track('pay_done', { total, count });
    router.replace('/done');
  };

  // 결제하기 → 카카오 로그인(처음 한 번) → 돌아오면 바로 기록
  const pay = async () => {
    track('pay_click', { total, count, loggedIn });
    if (loggedIn) return record();
    await signInWithKakao('/order?pay=1');
  };
  useEffect(() => {
    if (resume === '1' && loggedIn && cart.items.length) record();
  }, [resume, loggedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1 }}>
      <OpenBanner />
      <ScrollView>
        <Text style={s.title}>받는 사람 정보</Text>
        <View style={s.box}>
          {[['이름', name, setName], ['연락처', phone, setPhone], ['주소', addr, setAddr]].map(([l, v, set]) => (
            <View key={l as string} style={{ gap: 6 }}>
              <Text style={T.small}>{l as string}</Text>
              <TextInput value={v as string} onChangeText={set as (t: string) => void} style={s.input} placeholderTextColor={C.muted} placeholder={l as string} accessibilityLabel={l as string} />
            </View>
          ))}
        </View>
        <View style={s.div} />
        <Text style={s.title}>총 상품 {count}개</Text>
        <View style={s.box}>
          <Text style={s.badge}>오픈 후 순차 배송</Text>
          {cart.items.map((x) => (
            <Text key={x.product.id} style={T.body}>{x.product.brand} {x.product.name} · {x.qty}개</Text>
          ))}
        </View>
        <View style={s.div} />
        <Text style={s.title}>결제 정보</Text>
        <View style={s.box}>
          <View style={s.line}><Text style={T.body}>총 상품가격</Text><Text style={T.body}>{won(total)}</Text></View>
          <View style={s.line}><Text style={T.body}>배송비</Text><Text style={T.body}>무료</Text></View>
          <View style={s.line}><Text style={T.h2}>총 결제금액</Text><Text style={[T.h2, { color: C.green }]}>{won(total)}</Text></View>
        </View>
        <Text style={[T.caption, { padding: 16 }]}>주문 내용을 확인했으며, 결제에 동의합니다.</Text>
      </ScrollView>
      <BottomBar>
        {!loggedIn && <Text style={[T.caption, { textAlign: 'center' }]}>결제하기를 누르면 카카오로 3초 만에 로그인해요</Text>}
        <Btn label="결제하기" onPress={pay} />
      </BottomBar>
    </View>
  );
}

const s = StyleSheet.create({
  title: { ...T.h2, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  box: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  input: { borderWidth: 1, borderColor: '#d5dbd8', borderRadius: 10, padding: 14, fontSize: 16, color: C.ink },
  div: { height: 8, backgroundColor: C.bg },
  badge: { alignSelf: 'flex-start', backgroundColor: C.greenLight, color: C.greenDark, fontWeight: '700', fontSize: 13, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
