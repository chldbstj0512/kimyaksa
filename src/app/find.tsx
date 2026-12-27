import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { back, Button, Failed, go, ItemRow, Loading, Thumb } from '@/components/dual';
import { D, F, PILL, X } from '@/lib/design';
import { cleanQuery, searchItems, useCatalog, type Item } from '@/lib/catalog';
import { track } from '@/lib/track';

/** 검색. mode=combo 면 두 개를 고르고, with=ids 면 이미 고른 것에 하나를 더한다 */
export default function Find() {
  const p = useLocalSearchParams<{ q?: string; mode?: string; with?: string }>();
  const { cat, items, failed } = useCatalog();
  const [q, setQ] = useState(p.q ?? '');
  const [picked, setPicked] = useState<number[]>(() => (p.with ?? '').split(',').map(Number).filter(Boolean));
  const [sent, setSent] = useState('');
  const combo = p.mode === 'combo' || !!p.with;

  const { list, note } = useMemo(() => {
    if (!cat) return { list: [], note: null };
    const r = cleanQuery(q) ? searchItems(cat, q) : { list: cat.products.filter((x) => x.hasData).slice(0, 30), note: null };
    return { note: r.note, list: r.list.filter((x) => !picked.includes(x.id)) };
  }, [cat, q, picked]);
  const chosen = picked.map((id) => items?.find((x) => x.id === id)).filter(Boolean) as Item[];

  useEffect(() => {
    if (!q.trim() || !cat) return;
    const t = setTimeout(() => track('search', { q: q.trim().slice(0, 60), results: searchItems(cat, q).list.length, combo }), 900);
    return () => clearTimeout(t);
  }, [q, cat, combo]);

  const pick = (x: Item) => {
    track('select_product', { product_id: x.id, nth: picked.length + 1, combo });
    if (!combo) return go(`/p/${x.id}`);
    const next = [...picked, x.id];
    if (next.length < 2) { setPicked(next); setQ(''); return; }
    router.replace(`/combo?ids=${next.join(',')}` as never);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="뒤로" style={s.icon}><Ionicons name="chevron-back" size={24} color={D.ink} /></Pressable>
        <View style={s.box}>
          <TextInput value={q} onChangeText={setQ} autoFocus={!p.q} placeholder={chosen.length ? '같이 먹는 영양제 이름' : '영양제나 브랜드 이름'} placeholderTextColor={D.muted} style={s.input} accessibilityLabel="영양제 검색" returnKeyType="search" />
          {!!q && <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="검색어 지우기" style={s.icon}><Ionicons name="close-circle" size={20} color={D.muted} /></Pressable>}
        </View>
      </View>
      {combo && (
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14, gap: 12 }}>
          <Text style={X.h2}>{chosen.length ? '같이 먹는 걸 하나 더 골라주세요' : '먼저 하나를 골라주세요'}</Text>
          {chosen.map((x, i) => (
            <View key={x.id} style={[s.chosen, { backgroundColor: PILL[i % 4].bg }]}>
              <Thumb p={x} size={40} tint={D.white} />
              <Text style={[X.small, { flex: 1, color: D.ink, fontWeight: '500' }]} numberOfLines={1}>{x.name}</Text>
              <Pressable onPress={() => setPicked(picked.filter((id) => id !== x.id))} accessibilityRole="button" accessibilityLabel={`${x.name} 빼기`} style={s.icon}><Ionicons name="close" size={20} color={D.sub} /></Pressable>
            </View>
          ))}
        </View>
      )}
      {failed ? <Failed /> : !items ? <Loading /> : (
        <FlatList
          data={list}
          keyExtractor={(x) => String(x.id)}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <ItemRow p={item} onPress={() => pick(item)} />}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListHeaderComponent={note ? <Text style={[X.small, { paddingHorizontal: 20, paddingBottom: 8 }]}>{note}</Text> : undefined}
          ListFooterComponent={cleanQuery(q).length > 1 ? (
            <View style={{ padding: 20, gap: 12 }}>
              <Text style={X.small}>{list.length ? '찾는 제품이 없나요?' : `‘${q.trim()}’은 아직 없어요. 이름을 다르게 적어보거나 알려주세요.`}</Text>
              <Button tone="line" label={sent === q.trim() ? '알려주셔서 고마워요' : '이 제품 추가해 주세요'} disabled={sent === q.trim()} onPress={() => { track('missing_product', { q: q.trim().slice(0, 60) }); setSent(q.trim()); }} />
            </View>
          ) : undefined}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingRight: 20, paddingLeft: 6, height: 64 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  box: { flex: 1, height: 48, borderRadius: 24, backgroundColor: D.bg, paddingLeft: 18, paddingRight: 2, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, minWidth: 0, height: 48, fontFamily: F, fontSize: 16, color: D.ink, outlineStyle: 'none' as never },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 10, borderRadius: 18, height: 60 },
});
