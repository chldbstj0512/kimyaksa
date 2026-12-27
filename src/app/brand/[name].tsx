import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Failed, go, Header, ItemRow, Loading } from '@/components/dual';
import { D, PILL, X } from '@/lib/design';
import { useCatalog } from '@/lib/catalog';
import { track } from '@/lib/track';

export default function Brand() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const { items, failed } = useCatalog();
  const list = items?.filter((p) => p.brand === name).sort((a, b) => Number(b.hasData) - Number(a.hasData));
  const known = list?.filter((p) => p.hasData) ?? [];
  const total = known.length;
  const count = new Map<string, number>();
  known.forEach((p) => p.ings.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1)));
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 5);
  useEffect(() => { track('view_brand', { brand: name }); }, [name]);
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
