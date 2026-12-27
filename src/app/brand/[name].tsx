import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Failed, go, Header, ItemRow, Loading } from '@/components/dual';
import { D, PILL, X } from '@/lib/design';
import { useItems } from '@/lib/nutrition';
import { supabase } from '@/lib/supabase';
import { track } from '@/lib/track';

export default function Brand() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const { items, failed } = useItems();
  const list = items?.filter((p) => p.brand === name).sort((a, b) => Number(b.hasData) - Number(a.hasData));
  const ids = list?.filter((p) => p.hasData).map((p) => p.id).join(',') ?? '';
  const total = ids ? ids.split(',').length : 0;
  const [top, setTop] = useState<[string, number][]>([]);
  useEffect(() => { track('view_brand', { brand: name }); }, [name]);
  useEffect(() => {
    if (!ids) return;
    supabase.from('product_ingredients').select('product_id,ingredient').in('product_id', ids.split(',').map(Number)).then(({ data }) => {
      const m = new Map<string, Set<number>>();
      data?.forEach((r) => m.set(r.ingredient, (m.get(r.ingredient) ?? new Set()).add(r.product_id)));
      setTop([...m.entries()].map(([k, v]) => [k, v.size] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 5));
    });
  }, [ids]);
  return (
    <View style={{ flex: 1 }}>
      <Header />
      {failed ? <Failed /> : !list ? <Loading /> : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 }}>
            <Text style={X.hero}>{name}</Text>
            <Text style={[X.body, { color: D.sub, marginTop: 4 }]}>성분을 볼 수 있는 제품 {total}개</Text>
          </View>
          {top.length > 0 && (
            <View style={{ marginHorizontal: 20, marginBottom: 20, padding: 22, borderRadius: 24, backgroundColor: PILL[0].bg, gap: 14 }}>
              <Text style={X.h3}>이 브랜드 제품에 자주 든 성분</Text>
              {top.map(([k, v]) => (
                <View key={k} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={[X.small, { color: D.ink }]}>{k}</Text><Text style={X.small}>{v}개 제품</Text></View>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: D.white }}><View style={{ height: 8, borderRadius: 4, width: `${(v / total) * 100}%`, backgroundColor: PILL[0].fg }} /></View>
                </View>
              ))}
            </View>
          )}
          {list.map((p) => <ItemRow key={p.id} p={p} onPress={() => { track('select_product', { product_id: p.id, nth: 1, from: 'brand' }); go(`/p/${p.id}`); }} />)}
        </ScrollView>
      )}
    </View>
  );
}
