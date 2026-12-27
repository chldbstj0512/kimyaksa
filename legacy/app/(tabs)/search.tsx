import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { expandQuery, TRENDING } from '@/data/searchKeywords';
import { TAB_SPACE } from '@/components/GlassTabBar';
import { ProductRow } from '@/components/ui';
import { PRODUCT_FIELDS, supabase, type Product } from '@/lib/supabase';
import { C, T } from '@/lib/theme';
import { track } from '@/lib/track';

export default function Search() {
  const { cat, q: q0 } = useLocalSearchParams<{ cat?: string; q?: string }>();
  const [q, setQ] = useState(q0 ?? '');
  const [lastQ0, setLastQ0] = useState(q0);
  if (q0 !== lastQ0) {
    setLastQ0(q0);
    setQ(q0 ?? '');
  }
  const [items, setItems] = useState<Product[]>([]);
  const [note, setNote] = useState<string | undefined>();

  useEffect(() => {
    const t = setTimeout(async () => {
      let req = supabase.from('products').select(PRODUCT_FIELDS).order('list_no').limit(60);
      if (q.trim()) {
        const k = q.trim();
        // 2030 검색어(분홍이·리포좀 등)를 제품명 키워드·성분으로 넓혀서 찾기
        const ex = expandQuery(k);
        const ingOr = ex.ings.map((x) => `ingredient.ilike."%${x}%"`).join(',');
        const { data: ing } = await supabase.from('product_ingredients').select('product_id').or(ingOr).limit(800);
        const ids = [...new Set((ing ?? []).map((r) => r.product_id))];
        const or = ex.names.flatMap((x) => [`name.ilike."%${x}%"`, `brand.ilike."%${x}%"`]);
        if (ids.length) or.push(`id.in.(${ids.join(',')})`);
        req = req.or(or.join(','));
        setNote(ex.note);
        track('search', { q: k });
      } else {
        setNote(undefined);
        if (cat === '2030 인기') req = req.not('trend', 'is', null);
        else if (cat) req = req.eq('category', cat);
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
      {!q && !cat && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>요즘 많이 찾는</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TRENDING.map((t, i) => (
              <Pressable key={t} onPress={() => setQ(t)} style={s.chip} accessibilityRole="button">
                <Text style={{ fontSize: 14, fontWeight: '700', color: C.green }}>{i + 1}</Text>
                <Text style={{ fontSize: 14, color: C.ink }}>{t}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      {!!q && !!note && <Text style={[T.small, { paddingHorizontal: 16, paddingBottom: 6, color: C.greenDark }]}>{note}</Text>}
      <Text style={[T.caption, { paddingHorizontal: 16 }]}>{q ? `‘${q}’ 검색 결과` : cat ?? '전체'} · {items.length}개</Text>
      <FlatList ListFooterComponent={<View style={{ height: TAB_SPACE + 20 }} />} data={items} keyExtractor={(p) => String(p.id)} renderItem={({ item }) => <ProductRow p={item} onPress={() => router.push(`/product/${item.id}`)} />} />
    </View>
  );
}

const s = StyleSheet.create({
  chip: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.bg, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12 },
  input: { margin: 16, marginBottom: 8, padding: 14, fontSize: 16, borderRadius: 12, backgroundColor: C.bg, color: C.ink },
});
