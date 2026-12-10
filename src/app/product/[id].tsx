import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomBar, Btn, IngredientBars, OpenBanner, Price, ProductThumb, type RefRow } from '@/components/ui';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/auth';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cart = useCart();
  const [p, setP] = useState<Product | null>(null);
  const [ings, setIngs] = useState<RefRow[]>([]);
  const [sharedRaw, setShared] = useState<string[]>([]);
  const { session } = useSession();
  const [liked, setLiked] = useState(false);
  useEffect(() => {
    if (session) supabase.from('likes').select('product_id').eq('user_id', session.user.id).eq('product_id', Number(id)).then(({ data }) => setLiked(!!data?.length));
  }, [session, id]);
  const toggleLike = async () => {
    if (!session) return router.push({ pathname: '/login', params: { next: `/product/${id}` } });
    if (liked) await supabase.from('likes').delete().eq('user_id', session.user.id).eq('product_id', Number(id));
    else await supabase.from('likes').insert({ user_id: session.user.id, product_id: Number(id) });
    setLiked(!liked);
    track(liked ? 'unlike' : 'like', { product_id: Number(id) });
  };

  useEffect(() => {
    const pid = Number(id);
    supabase.from('products').select(`${PRODUCT_FIELDS},manufacturer`).eq('id', pid).single().then(({ data }) => setP(data as Product));
    supabase.rpc('product_ingredient_ref', { p_id: pid }).then(({ data }) => setIngs((data as RefRow[]) ?? []));
    track('view_product', { product_id: pid });
  }, [id]);

  // 내 장바구니와 비교: 이 제품과 장바구니 상품에 같이 들어 있는 성분
  useEffect(() => {
    const others = cart.items.map((x) => x.product.id).filter((x) => x !== Number(id));
    if (!others.length || !ings.length) return;
    supabase
      .from('product_ingredients')
      .select('ingredient')
      .in('product_id', others)
      .then(({ data }) => {
        const mine = new Set(ings.map((i) => i.ingredient));
        setShared([...new Set((data ?? []).map((r) => r.ingredient).filter((x) => mine.has(x)))]);
      });
  }, [cart.items, ings, id]);

  const shared = cart.items.length > 1 || !cart.items.some((x) => x.product.id === Number(id)) ? sharedRaw : [];
  if (!p) return null;
  const inCart = cart.items.some((x) => x.product.id === p.id);

  return (
    <View style={{ flex: 1 }}>
      <OpenBanner />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ alignItems: 'center', padding: 24, backgroundColor: C.bg }}>
          <ProductThumb p={p} size={220} />
        </View>
        <View style={s.block}>
          <Text style={T.small}>{p.brand}</Text>
          <Text style={T.title}>{p.name}</Text>
          <Text onPress={toggleLike} accessibilityRole="button" style={{ color: liked ? C.red : C.muted, fontSize: 15, fontWeight: '700' }}>{liked ? '♥ 좋아요함' : '♡ 좋아요'}</Text>
          <Text style={[T.caption, { marginTop: 4 }]}>오픈 예정가 (시중가 대비)</Text>
          <Price p={p} big />
        </View>

        {cart.items.length > 0 && (
          <View style={[s.card, { backgroundColor: shared.length ? C.redLight : C.greenLight }]}>
            <Text style={T.h2}>내 장바구니와 비교</Text>
            <Text style={T.body}>{shared.length ? `${shared.join(', ')}이(가) 장바구니 상품에도 들어 있어요.` : '장바구니 상품과 겹치는 성분이 없어요.'}</Text>
          </View>
        )}

        <View style={s.block}>
          <Text style={T.h2}>하루 기준 대비 얼마나 채울까?</Text>
          <Text style={[T.caption, { marginBottom: 8 }]}>1일 섭취량 기준 · 식약처 신고 성분 · 비타민·미네랄은 1일 영양성분 기준치, 기능성 원료는 권장 섭취 범위 대비</Text>
          <IngredientBars rows={ings} />
          {!ings.length && <Text style={T.small}>성분 정보를 준비 중이에요.</Text>}
        </View>
      </ScrollView>
      <BottomBar>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn
            label={inCart ? '장바구니 보기' : '장바구니 담기'}
            kind="outline"
            style={{ flex: 1 }}
            onPress={() => {
              if (!inCart) {
                cart.add(p);
                track('add_to_cart', { product_id: p.id });
              } else router.push('/cart');
            }}
          />
          <Btn
            label="바로 구매"
            style={{ flex: 1 }}
            onPress={() => {
              if (!inCart) cart.add(p);
              track('buy_now', { product_id: p.id });
              router.push('/cart');
            }}
          />
        </View>
      </BottomBar>
    </View>
  );
}

const s = StyleSheet.create({
  block: { padding: 16, gap: 6 },
  card: { marginHorizontal: 16, padding: 16, borderRadius: 14, gap: 4 },
  ing: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line },
});
