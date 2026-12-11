import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { TAB_SPACE } from '@/components/GlassTabBar';
import { OpenBanner, ProductRow } from '@/components/ui';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

const CATS = ['멀티비타민', '비타민D', '오메가3', '유산균', '눈(루테인)', '간(밀크씨슬)', '관절', '홍삼'];

export default function Home() {
  const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    track('view_home');
    // v1.0: 판매 표시된 상품 우선, 없으면 사진·매칭이 확실한 상품
    supabase
      .from('products')
      .select(PRODUCT_FIELDS)
      .not('image_url', 'is', null)
      .eq('image_match', '확실')
      .order('on_sale', { ascending: false })
      .order('list_no')
      .limit(30)
      .then(({ data }) => setItems((data as Product[]) ?? []));
  }, []);

  return (
    <FlatList ListFooterComponent={<View style={{ height: TAB_SPACE + 20 }} />}
      style={{ backgroundColor: C.white }}
      data={items}
      keyExtractor={(p) => String(p.id)}
      ListHeaderComponent={
        <View>
          <OpenBanner />
          <Pressable style={s.search} onPress={() => router.push('/search')} accessibilityRole="search">
            <Text style={[T.body, { color: C.muted }]}>제품명·성분 검색 (루테인, 마그네슘)</Text>
          </Pressable>
          <View style={s.hero}>
            <Text style={T.title}>영양제, 같이 먹어도 될까?</Text>
            <Text style={T.small}>담으면 겹치는 성분을 알려 드려요</Text>
            <View style={s.chips}>
              {CATS.map((c) => (
                <Pressable key={c} style={s.chip} onPress={() => router.push({ pathname: '/search', params: { cat: c } })}>
                  <Text style={s.chipText}>{c}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 2 }}>
            <Text style={T.h2}>많이 찾는 영양제</Text>
            <Text style={T.caption}>식약처 신고 성분 확인 완료 상품</Text>
          </View>
        </View>
      }
      renderItem={({ item, index }) => <ProductRow rank={index + 1} p={item} onPress={() => router.push(`/product/${item.id}`)} />}
    />
  );
}

const s = StyleSheet.create({
  search: { margin: 16, marginBottom: 8, padding: 16, borderRadius: 12, backgroundColor: C.bg },
  hero: { margin: 16, padding: 20, borderRadius: 16, backgroundColor: C.greenLight, gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.white },
  chipText: { fontSize: 14, fontWeight: '600', color: C.greenDark },
});
