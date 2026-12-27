import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Failed, go, Header, ItemRow, Loading, Sources } from '@/components/dual';
import { useCatalog } from '@/lib/catalog';
import { groupNames, isHidden } from '@/lib/cautions';
import { D, X } from '@/lib/design';
import { track } from '@/lib/track';

const ALL = '전체';
const MAX = 4;

/** 주제별 고르기 화면. 제목·성분군·대표 주의는 DB themes 표에서 온다 */
export default function ThemePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { cat, failed } = useCatalog();
  const [kind, setKind] = useState(ALL);
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => { track('view_theme', { theme: slug }); }, [slug]);

  const theme = cat?.themes.find((t) => t.slug === slug);
  if (failed || (cat && !theme)) return <><Header /><Failed /></>;
  if (!cat || !theme) return <><Header /><Loading /></>;

  const group = cat.groups[theme.group_key];
  const rule = cat.rules.find((r) => r.id === theme.rule_id);
  const all = cat.products.map((p) => ({ p, names: groupNames(p.ings, group) })).filter(({ p, names }) => names.length > 0 && !theme.excluded.includes(p.id));
  const has = (ings: string[]) => !!rule && ings.some((x) => rule.ingredients.includes(x));
  const kinds = [ALL, ...cat.rules.filter((r) => r.avoid_groups.includes(theme.group_key)).map((r) => r.short_name)];
  const list = all.filter(({ names }) => kind === ALL || names.includes(kind));
  const main = all.filter(({ p }) => has(p.ings));
  const hiddenCount = rule ? main.filter(({ p }) => isHidden(p.name, rule)).length : 0;
  const toggle = (id: number) => {
    const on = picked.includes(id);
    if (!on) track('select_product', { product_id: id, nth: picked.length + 1, from: `theme:${slug}` });
    setPicked(on ? picked.filter((x) => x !== id) : [...picked, id].slice(0, MAX));
  };

  return (
    <View style={{ flex: 1 }}>
      <Header />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 10 }}>
          <Text style={X.hero}>{theme.title}</Text>
          <Text style={[X.body, { color: D.sub }]}>{theme.subtitle}</Text>
        </View>

        {rule && (
          <View style={{ marginHorizontal: 20, marginTop: 24, padding: 20, borderRadius: 20, backgroundColor: D.warnBg, gap: 10 }}>
            <Text style={X.h3}>{rule.short_name} 제품은 {group.label} 없이 따로 드세요</Text>
            {hiddenCount > 0 && <Text style={[X.small, { color: D.ink }]}>여기 있는 {rule.short_name} 제품 {main.length}개 중 {hiddenCount}개는 이름에 {rule.short_name} 표시가 없어요. 모르고 겹쳐 먹기 쉬워요.</Text>}
            <Sources list={rule.sources.slice(0, 1)} />
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 8 }}>
          {kinds.map((k) => {
            const on = k === kind;
            return <Pressable key={k} onPress={() => { setKind(k); track('theme_filter', { theme: slug, kind: k }); }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ height: 40, borderRadius: 20, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: on ? D.ink : D.bg }}><Text style={[X.small, { color: on ? D.white : D.ink }]}>{k}</Text></Pressable>;
          })}
        </View>
        {list.map(({ p, names }) => {
          const on = picked.includes(p.id);
          return (
            <View key={p.id}>
              <ItemRow p={p} onPress={() => toggle(p.id)} selected={on} right={<Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={on ? D.ink : '#c5c9d3'} />}
                note={`${names.join(', ')} 들어 있음${rule && has(p.ings) && isHidden(p.name, rule) ? ' · 이름엔 없어요' : ''}`} />
            </View>
          );
        })}
        <Pressable onPress={() => { track('missing_open', { from: `theme:${slug}` }); go('/find?mode=combo'); }} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 20, paddingTop: 8 }}><Text style={X.h3}>찾는 제품이 없으면 이름으로 검색하기 ›</Text></Pressable>
      </ScrollView>
      {picked.length > 0 && (
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, backgroundColor: D.white, borderTopWidth: 1, borderColor: D.line }}>
          <Button label={picked.length > 1 ? `${picked.length}개 같이 먹어도 되는지 보기` : '같이 먹는 영양제 더하기'} onPress={() => go(picked.length > 1 ? `/combo?ids=${picked.join(',')}` : `/find?with=${picked[0]}`)} />
        </View>
      )}
    </View>
  );
}
