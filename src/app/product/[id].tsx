import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IngredientPanel } from '@/components/ingredients';
import { BottomBar, Btn, OpenBanner, Price, ProductThumb, type RefRow } from '@/components/ui';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/auth';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cart = useCart();
  const [p, setP] = useState<(Product & { manufacturer?: string | null }) | null>(null);
  const [ings, setIngs] = useState<RefRow[]>([]);
  const [sharedRaw, setShared] = useState<string[]>([]);
  const { session } = useSession();
  const [liked, setLiked] = useState(false);
  const [tab, setTab] = useState<'info' | 'ing' | 'review'>('ing');
  const [notes, setNotes] = useState<{ fn: string[]; caution: string[]; raw?: { name: string; kind: string }[] } | null>(null);
  useEffect(() => {
    const base = Platform.OS === 'web' ? '' : 'https://kimyaksa.vercel.app';
    fetch(`${base}/notes/${id}.json`).then((r) => (r.ok ? r.json() : null)).then(setNotes).catch(() => setNotes(null));
  }, [id]);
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

        <View style={s.tabs}>
          {([['info', '상품정보'], ['ing', '성분'], ['review', '후기']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]} accessibilityRole="tab">
              <Text style={{ fontSize: 16, fontWeight: tab === k ? '700' : '400', color: tab === k ? C.ink : C.muted }}>{l}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'ing' && <IngredientPanel rows={ings} shared={shared} onShared={() => router.push('/cart')} />}

        {tab === 'info' && (
          <View style={{ padding: 20, gap: 20 }}>
            {cart.items.length > 0 && (
              <View style={[s.card, { marginHorizontal: 0, backgroundColor: shared.length ? C.redLight : C.greenLight }]}>
                <Text style={T.h2}>내 장바구니와 비교</Text>
                <Text style={T.body}>{shared.length ? `${shared.join(', ')}이(가) 장바구니 상품에도 들어 있어요.` : '장바구니 상품과 겹치는 성분이 없어요.'}</Text>
              </View>
            )}
            {!!notes?.fn.length && (
              <View style={{ gap: 8 }}>
                <Text style={T.h2}>식약처 인정 기능성</Text>
                {notes.fn.map((t) => <Text key={t} style={T.small}>• {t}</Text>)}
              </View>
            )}
            {!!notes?.raw?.length && (
              <View style={{ gap: 8 }}>
                <Text style={T.h2}>기능성 원료</Text>
                {notes.raw.map((r) => (
                  <View key={r.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={[T.small, { flex: 1, color: C.ink }]}>{r.name}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: r.kind === '개별인정형' ? C.greenDark : C.muted }}>{r.kind === '개별인정형' ? '개별인정' : '고시형'}</Text>
                  </View>
                ))}
                <Text style={T.caption}>개별인정: 원료사가 자료를 내서 식약처에 따로 인정받은 원료예요.</Text>
              </View>
            )}
            {!!p.manufacturer && <Text style={T.small}>제조: {p.manufacturer}</Text>}
          </View>
        )}

        {tab === 'review' && (
          <View style={{ padding: 20, gap: 6 }}>
            <Text style={T.h2}>아직 후기가 없어요</Text>
            <Text style={T.small}>오픈 후 첫 구매하신 분들의 후기를 받을 예정이에요.</Text>
          </View>
        )}

        {tab !== 'review' && !!notes?.caution.length && (
          <View style={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }}>
            <Text style={{ fontSize: 20, fontWeight: '700', color: C.ink }}>섭취 시 주의사항</Text>
            <View style={{ backgroundColor: '#fff8ec', borderRadius: 12, padding: 14, gap: 6 }}>
              {notes.caution.map((t) => <Text key={t} style={{ fontSize: 13, color: C.sub, lineHeight: 20 }}>• {t}</Text>)}
            </View>
            <Text style={T.caption}>출처: 식약처 품목제조신고 (제품별 신고 내용)</Text>
          </View>
        )}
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
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.line, marginTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingTop: 14, paddingBottom: 12, borderBottomWidth: 3, borderColor: 'transparent' },
  tabOn: { borderColor: C.ink },
  ing: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line },
});
