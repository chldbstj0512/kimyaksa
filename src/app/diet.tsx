import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Failed, go, Header, ItemRow, Loading, Sources } from '@/components/dual';
import { D, X } from '@/lib/design';
import { cautionsOf, GARCINIA, loadFatProducts, useItems, type Item } from '@/lib/nutrition';
import { track } from '@/lib/track';

const KINDS = ['전체', '가르시니아', '카테킨'];
/** 이름만 봐서는 가르시니아가 들었는지 알 수 없는 제품 */
const hidden = (p: Item, names: string[]) => names.includes('가르시니아') && !/가르시니아|HCA/i.test(p.name);

export default function Diet() {
  const { items, failed } = useItems();
  const [fat, setFat] = useState<Map<number, string[]> | null>(null);
  const [bad, setBad] = useState(false);
  const [kind, setKind] = useState('전체');
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => {
    track('view_diet');
    let on = true;
    loadFatProducts().then((m) => on && setFat(m)).catch(() => on && setBad(true));
    return () => { on = false; };
  }, []);

  const all = items && fat ? items.filter((p) => fat.has(p.id) && p.category !== '남성' && !p.name.includes('수출용')) : null;
  const list = all?.filter((p) => kind === '전체' || fat!.get(p.id)!.includes(kind)) ?? [];
  const garcinia = all?.filter((p) => fat!.get(p.id)!.includes('가르시니아')) ?? [];
  const hiddenCount = garcinia.filter((p) => hidden(p, fat!.get(p.id)!)).length;
  const toggle = (id: number) => {
    const on = picked.includes(id);
    if (!on) track('select_product', { product_id: id, nth: picked.length + 1, from: 'diet' });
    setPicked(on ? picked.filter((x) => x !== id) : [...picked, id].slice(0, 4));
  };

  if (failed || bad) return <><Header /><Failed /></>;
  if (!all) return <><Header /><Loading /></>;
  return (
    <View style={{ flex: 1 }}>
      <Header />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 10 }}>
          <Text style={X.hero}>지금 먹는{'\n'}다이어트 보조제를 골라주세요</Text>
          <Text style={[X.body, { color: D.sub }]}>같이 먹지 않는 게 좋은 조합인지 알려드려요.</Text>
        </View>

        <View style={{ marginHorizontal: 20, marginTop: 24, padding: 20, borderRadius: 20, backgroundColor: D.warnBg, gap: 10 }}>
          <Text style={X.h3}>가르시니아는 다른 체지방 감소 제품과 같이 먹지 않아요</Text>
          <Text style={[X.small, { color: D.ink }]}>여기 있는 가르시니아 제품 {garcinia.length}개 중 {hiddenCount}개는 제품 이름에 가르시니아가 안 적혀 있어요. 모르고 겹쳐 먹기 쉬워요.</Text>
          <Sources list={cautionsOf([{ ingredient: GARCINIA }])[0].sources.slice(0, 1)} />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 8 }}>
          {KINDS.map((k) => {
            const on = k === kind;
            return <Pressable key={k} onPress={() => { setKind(k); track('diet_filter', { kind: k }); }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ height: 40, borderRadius: 20, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: on ? D.ink : D.bg }}><Text style={[X.small, { color: on ? D.white : D.ink }]}>{k}</Text></Pressable>;
          })}
        </View>
        {list.map((p) => {
          const on = picked.includes(p.id); const names = fat!.get(p.id)!;
          return (
            <View key={p.id}>
              <ItemRow p={p} onPress={() => toggle(p.id)} selected={on} right={<Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={on ? D.ink : '#c5c9d3'} />}
                note={`${names.join(', ')} 들어 있음${hidden(p, names) ? ' · 이름엔 없어요' : ''}`} />
            </View>
          );
        })}
        <Pressable onPress={() => { track('missing_open', { from: 'diet' }); go('/find?mode=combo'); }} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 20, paddingTop: 8 }}><Text style={X.h3}>찾는 제품이 없으면 이름으로 검색하기 ›</Text></Pressable>
      </ScrollView>
      {picked.length > 0 && (
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, backgroundColor: D.white, borderTopWidth: 1, borderColor: D.line }}>
          <Button label={picked.length > 1 ? `${picked.length}개 같이 먹어도 되는지 보기` : '같이 먹는 영양제 더하기'} onPress={() => go(picked.length > 1 ? `/combo?ids=${picked.join(',')}` : `/find?with=${picked[0]}`)} />
        </View>
      )}
    </View>
  );
}
