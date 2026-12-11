import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { TAB_SPACE } from '@/components/GlassTabBar';
import { ProductRow } from '@/components/ui';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function Search() {
  const { cat } = useLocalSearchParams<{ cat?: string }>();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    const t = setTimeout(async () => {
      let req = supabase.from('products').select(PRODUCT_FIELDS).order('list_no').limit(60);
      if (q.trim()) {
        const k = q.trim();
        // 제품명·브랜드 또는 성분 이름으로 찾기
        const { data: ing } = await supabase.from('product_ingredients').select('product_id').ilike('ingredient', `%${k}%`).limit(500);
        const ids = [...new Set((ing ?? []).map((r) => r.product_id))];
        const or = [`name.ilike.%${k}%`, `brand.ilike.%${k}%`];
        if (ids.length) or.push(`id.in.(${ids.join(',')})`);
        req = req.or(or.join(','));
        track('search', { q: k });
      } else if (cat) {
        req = req.eq('category', cat);
      }
      const { data } = await req;
      setItems((data as Product[]) ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [q, cat]);

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={cat ? `${cat} 안에서 찾기` : '제품명·브랜드·성분'}
        placeholderTextColor={C.muted}
        style={s.input}
        autoFocus={!cat}
        returnKeyType="search"
        accessibilityLabel="검색어"
      />
      <Text style={[T.caption, { paddingHorizontal: 16 }]}>{q ? `‘${q}’ 검색 결과` : cat ?? '전체'} · {items.length}개</Text>
      <FlatList ListFooterComponent={<View style={{ height: TAB_SPACE + 20 }} />} data={items} keyExtractor={(p) => String(p.id)} renderItem={({ item }) => <ProductRow p={item} onPress={() => router.push(`/product/${item.id}`)} />} />
    </View>
  );
}

const s = StyleSheet.create({
  input: { margin: 16, marginBottom: 8, padding: 14, fontSize: 16, borderRadius: 12, backgroundColor: C.bg, color: C.ink },
});
