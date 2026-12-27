import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Failed, go, Loading, Thumb, TwoPills } from '@/components/dual';
import { D, F, PILL, X } from '@/lib/design';
import { useCatalog, type Item } from '@/lib/catalog';
import { track } from '@/lib/track';

export default function Home() {
  const { cat, items, failed } = useCatalog();
  useEffect(() => { track('view_home', { v: 'dual1' }); }, []);
  const brands = useMemo(() => {
    const m = new Map<string, Item[]>();
    items?.filter((p) => p.hasData).forEach((p) => m.set(p.brand, [...(m.get(p.brand) ?? []), p]));
    return [...m.entries()].filter(([, v]) => v.length >= 4).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  }, [items]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={s.logo}><TwoPills size={20} /><Text style={{ fontFamily: F, fontSize: 21, fontWeight: '800', color: D.ink, letterSpacing: -0.6 }}>두알</Text></View>

      <View style={{ paddingHorizontal: 20, paddingTop: 28, gap: 20 }}>
        <Text style={X.hero}>내가 먹는 영양제,{'\n'}뭐가 들었을까?</Text>
        <Pressable onPress={() => { track('search_open', { from: 'home' }); go('/find'); }} accessibilityRole="search" accessibilityLabel="영양제 이름으로 검색" style={s.search}>
          <Text style={[X.body, { flex: 1, color: D.muted }]}>영양제 이름으로 성분 보기</Text>
          <Ionicons name="search" size={22} color={D.ink} />
        </Pressable>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, minHeight: 40 }}>
          {(cat?.chips ?? []).map(({ label: k, query }) => (
            <Pressable key={k} onPress={() => { track('kind_click', { kind: k }); go(`/find?q=${encodeURIComponent(query)}`); }} accessibilityRole="button" style={s.chip}><Text style={[X.small, { color: D.ink }]}>{k}</Text></Pressable>
          ))}
        </ScrollView>
      </View>

      <Pressable onPress={() => { track('combo_start', { from: 'home' }); go('/find?mode=combo'); }} accessibilityRole="button" style={({ pressed }) => [s.combo, pressed && { opacity: 0.9 }]}>
        <TwoPills size={58} />
        <Text style={[X.h1, { marginTop: 22 }]}>두 개를 같이 먹고 있다면{'\n'}겹치는 성분을 확인해 보세요</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14 }}><Text style={X.h3}>영양제 두 개 고르기</Text><Ionicons name="arrow-forward" size={18} color={D.ink} /></View>
      </Pressable>

      {cat?.themes.map((t) => (
        <Pressable key={t.slug} onPress={() => { track('theme_open', { theme: t.slug }); go(`/theme/${t.slug}`); }} accessibilityRole="button" style={({ pressed }) => [s.combo, { marginTop: 12, backgroundColor: PILL[0].bg }, pressed && { opacity: 0.9 }]}>
          <Text style={X.h1}>{t.home_title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14 }}><Text style={X.h3}>{t.home_cta}</Text><Ionicons name="arrow-forward" size={18} color={D.ink} /></View>
        </Pressable>
      ))}

      <View style={{ paddingTop: 44 }}>
        <Text style={[X.h2, { paddingHorizontal: 20, paddingBottom: 8 }]}>브랜드별로 보기</Text>
        {failed ? <Failed /> : !items ? <Loading /> : brands.map(([b, ps]) => (
          <Pressable key={b} onPress={() => { track('brand_click', { brand: b }); go(`/brand/${encodeURIComponent(b)}`); }} accessibilityRole="button" style={({ pressed }) => [s.brand, pressed && { backgroundColor: D.bg }]}>
            <View style={{ flex: 1 }}><Text style={X.h3} numberOfLines={1}>{b}</Text><Text style={X.cap}>성분을 볼 수 있는 제품 {ps.length}개</Text></View>
            <View style={{ flexDirection: 'row', gap: 6 }}>{ps.slice(0, 3).map((p) => <Thumb key={p.id} p={p} size={52} />)}</View>
          </Pressable>
        ))}
      </View>
      <Text style={[X.cap, { paddingHorizontal: 20, paddingTop: 32 }]}>성분과 함량은 식약처 신고 자료와 해외 라벨 자료를 바탕으로 정리했어요. 제품이 바뀌면 다를 수 있으니 드시는 제품의 표시를 함께 확인해 주세요. 두알은 제품을 팔지 않아요.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  logo: { height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { height: 58, borderRadius: 29, borderWidth: 1.5, borderColor: D.ink, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center' },
  chip: { height: 40, borderRadius: 20, paddingHorizontal: 16, backgroundColor: D.bg, justifyContent: 'center' },
  combo: { marginHorizontal: 20, marginTop: 36, padding: 24, paddingTop: 28, borderRadius: 28, backgroundColor: PILL[1].bg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
});
