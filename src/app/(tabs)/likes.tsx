import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { TAB_SPACE } from '@/components/GlassTabBar';
import { Btn, ProductRow } from '@/components/ui';
import { useSession } from '@/lib/auth';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { T } from '@/lib/theme';

export default function Likes() {
  const { session } = useSession();
  const [items, setItems] = useState<Product[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      supabase
        .from('likes')
        .select(`products(${PRODUCT_FIELDS})`)
        .eq('user_id', session.user.id)
        .then(({ data }) => setItems(((data ?? []) as unknown as { products: Product }[]).map((r) => r.products)));
    }, [session]),
  );
  if (!session)
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 12 }}>
        <Text style={T.h2}>로그인하면 좋아요한 상품을 모아 볼 수 있어요</Text>
        <Btn label="카카오로 로그인" kind="kakao" onPress={() => router.push({ pathname: '/login', params: { next: '/likes' } })} />
      </View>
    );
  return (
    <FlatList ListFooterComponent={<View style={{ height: TAB_SPACE + 20 }} />}
      data={items}
      keyExtractor={(p) => String(p.id)}
      ListHeaderComponent={<Text style={[T.small, { padding: 16 }]}>좋아요한 상품 {items.length}개</Text>}
      renderItem={({ item }) => <ProductRow p={item} onPress={() => router.push(`/product/${item.id}`)} />}
    />
  );
}
