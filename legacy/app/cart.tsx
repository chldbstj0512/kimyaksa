import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CompareTable } from '@/components/compare';
import { BottomBar, Btn, OpenBanner, ProductThumb } from '@/components/ui';
import { useCart } from '@/lib/cart';
import { COUPON, priceInfo, priceOf, supabase, won, type Overlap } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function Cart() {
  const cart = useCart();
  const [fetched, setOverlaps] = useState<Overlap[]>([]);
  const overlaps = cart.items.length > 1 ? fetched : [];

  useEffect(() => {
    track('view_cart', { count: cart.items.length });
    const ids = cart.items.map((x) => x.product.id);
    if (ids.length < 2) return;
    supabase.rpc('check_overlap', { p_ids: ids }).then(({ data }) => setOverlaps((data as Overlap[]) ?? []));
  }, [cart.items]);

  const total = cart.items.reduce((n, x) => n + (priceOf(x.product) ?? 0) * x.qty, 0);
  const listTotal = cart.items.reduce((n, x) => n + (priceInfo(x.product).list ?? 0) * x.qty, 0);
  const best = Math.max(total - COUPON, 0);
  const over = overlaps.filter((o) => o.over_limit);
  const names = overlaps.map((o) => o.ingredient);
  const title = over.length ? `${over[0].ingredient} 하루 상한을 넘어요` : `${names.slice(0, 2).join('·')}${names.length > 2 ? ` 외 ${names.length - 2}개` : ''} 성분이 겹쳐요`;
  const canOrder = cart.items.length > 0 && (overlaps.length === 0 || cart.overlapAck);


  if (!cart.items.length)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Text style={T.h2}>장바구니가 비어 있어요</Text>
        <Btn label="영양제 찾아보기" onPress={() => router.replace('/search')} />
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <OpenBanner />
      <ScrollView>
        {cart.items.map(({ product: p, qty }) => (
          <View key={p.id} style={s.row}>
            <ProductThumb p={p} size={72} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={T.caption}>{p.brand}</Text>
              <Text style={[T.body, { fontWeight: '500' }]} numberOfLines={2}>{p.name}</Text>
              <View style={s.qtyRow}>
                <View style={s.qty}>
                  <Pressable onPress={() => cart.setQty(p.id, qty - 1)} style={s.qbtn} accessibilityLabel="수량 줄이기"><Text style={T.body}>−</Text></Pressable>
                  <Text style={T.body}>{qty}</Text>
                  <Pressable onPress={() => cart.setQty(p.id, qty + 1)} style={s.qbtn} accessibilityLabel="수량 늘리기"><Text style={T.body}>+</Text></Pressable>
                </View>
                <Text style={[T.body, { fontWeight: '700' }]}>{won((priceOf(p) ?? 0) * qty)}</Text>
              </View>
            </View>
            <Pressable onPress={() => cart.remove(p.id)} accessibilityLabel="빼기" hitSlop={10}><Text style={T.caption}>✕</Text></Pressable>
          </View>
        ))}

        {overlaps.length > 0 && (
          <View style={{ padding: 16 }}>
            {cart.overlapAck ? (
              <Pressable style={[s.card, { backgroundColor: C.bg }]} onPress={() => cart.setOverlapAck(false)}>
                <Text style={T.body}>{overlaps.map((o) => o.ingredient).join('·')} 겹침 확인함 · 그대로 주문해요</Text>
                <Text style={[T.small, { color: C.greenDark, fontWeight: '700' }]}>다시 보기</Text>
              </Pressable>
            ) : (
              <View style={[s.card, { backgroundColor: C.redLight }]}>
                <Text style={T.h2}><Text style={{ color: C.red }}>● </Text>{title}</Text>
                <Text style={T.body}>어떤 걸 뺄지 AI 상담으로 정리해 드려요</Text>
                <Btn label="겹치는 영양제 제외하기" onPress={() => { track('overlap_exclude', { overlaps: names }); router.push('/chat?from=cart'); }} />
                <Btn label="괜찮아요, 그대로 살게요" kind="ghost" onPress={() => { cart.setOverlapAck(true); track('overlap_ok'); }} />
              </View>
            )}
          </View>
        )}

        <CompareTable products={cart.items.map((x) => x.product)} />

        <View style={s.sum}>
          <View style={s.line}><Text style={T.body}>시중가 합계</Text><Text style={T.body}>{won(listTotal)}</Text></View>
          <View style={s.line}><Text style={T.body}>오픈 할인</Text><Text style={[T.body, { color: C.red }]}>−{won(listTotal - total)}</Text></View>
          <View style={s.line}><Text style={T.body}>배송비</Text><Text style={T.body}>무료</Text></View>
          <View style={s.line}><Text style={T.h2}>결제 예정 금액</Text><Text style={T.h2}>{won(total)}</Text></View>
          <View style={s.line}><Text style={[T.small, { color: C.greenDark, fontWeight: '700' }]}>오픈 쿠폰 적용 시 최대</Text><Text style={[T.small, { color: C.greenDark, fontWeight: '700' }]}>{won(best)}</Text></View>
        </View>
      </ScrollView>
      <BottomBar>
        {!canOrder && <Text style={[T.caption, { textAlign: 'center' }]}>겹침을 확인하면 주문할 수 있어요</Text>}
        <Btn label="주문하기" disabled={!canOrder} onPress={() => { track('order_start', { total }); router.push('/order'); }} />
      </BottomBar>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, padding: 16, borderBottomWidth: 1, borderColor: C.line },
  qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: C.line, borderRadius: 8 },
  qbtn: { paddingHorizontal: 12, paddingVertical: 4 },
  card: { padding: 18, borderRadius: 14, gap: 10 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.white, borderRadius: 10, paddingVertical: 10, paddingLeft: 14, paddingRight: 8 },
  pickBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: C.green },
  sum: { margin: 16, padding: 16, borderRadius: 12, backgroundColor: C.bg, gap: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
