import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TAB_SPACE } from '@/components/GlassTabBar';
import { OpenBanner, ProductRow, ProductThumb } from '@/components/ui';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

// 고민별 찾기: 두 줄(4개씩)까지만. 누르면 고민 키워드로 검색
const CONCERNS = ['체중관리', '보습·탄력', '피부건강', '피로회복', '장건강', '눈건강', '수면·긴장', '혈행'];

export default function Home() {
  const [items, setItems] = useState<Product[]>([]);
  const [trend, setTrend] = useState<(Product & { trend: string })[]>([]);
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
    // 올리브영·면세점·인스타 공구에서 2030이 많이 찾는 상품
    supabase
      .from('products')
      .select(`${PRODUCT_FIELDS},trend`)
      .not('trend', 'is', null)
      .order('image_url', { nullsFirst: false })
      .limit(18)
      .then(({ data }) => setTrend((data as (Product & { trend: string })[]) ?? []));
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
            <Text style={T.title}>어떤 게 고민이세요?</Text>
            <Text style={T.small}>고민을 고르면 맞는 성분의 제품을 보여 드려요</Text>
            <View style={s.chips}>
              {CONCERNS.map((c) => (
                <Pressable key={c} style={s.chip} onPress={() => router.push({ pathname: '/search', params: { q: c } })}>
                  <Text style={s.chipText} numberOfLines={1}>{c}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          {trend.length > 0 && (
            <View style={{ paddingTop: 20, gap: 10 }}>
              <View style={{ paddingHorizontal: 16, gap: 2 }}>
                <Text style={T.h2}>요즘 2030이 많이 찾는</Text>
                <Text style={T.caption}>올리브영·면세점·인스타 공구 인기 상품</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
                {trend.map((p) => (
                  <Pressable key={p.id} style={s.tcard} onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="button">
                    <View style={s.timg}><ProductThumb p={p} size={96} /></View>
                    <Text style={s.tsrc} numberOfLines={1}>{p.trend}</Text>
                    <Text style={T.caption} numberOfLines={1}>{p.brand}</Text>
                    <Text style={s.tname} numberOfLines={2}>{p.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
          <View style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4, gap: 2 }}>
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
  tcard: { width: 128, gap: 3 },
  timg: { width: 128, height: 128, borderRadius: 16, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tsrc: { fontSize: 11, fontWeight: '700', color: C.green, marginTop: 4 },
  tname: { fontSize: 14, fontWeight: '600', color: C.ink, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 12 },
  chip: { width: '23.5%', paddingVertical: 10, borderRadius: 999, backgroundColor: C.white, alignItems: 'center' },
  chipText: { fontSize: 13, fontWeight: '600', color: C.greenDark },
});
