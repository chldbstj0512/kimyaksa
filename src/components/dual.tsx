import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { D, F, PILL, X } from '@/lib/design';
import type { Caution, Item } from '@/lib/nutrition';
import { imageUrl } from '@/lib/supabase';

export const go = (path: string) => router.push(path as never);
export const back = () => (router.canGoBack() ? router.back() : router.replace('/' as never));

/** 두 알이 겹치는 표시. 로고이자 결과 화면의 은유 */
export function TwoPills({ size = 28, apart = false }: { size?: number; apart?: boolean }) {
  const w = size * 1.25;
  const pill = (c: string, left: number): ViewStyle => ({ position: 'absolute', left, width: w, height: size, borderRadius: size, backgroundColor: c, mixBlendMode: 'multiply' });
  const gap = apart ? w * 1.12 : w * 0.62;
  return (
    <View style={{ width: gap + w, height: size }} accessibilityElementsHidden>
      <View style={pill(PILL[0].fg, 0)} />
      <View style={pill(PILL[1].fg, gap)} />
    </View>
  );
}

export function Header({ title, right }: { title?: string; right?: ReactNode }) {
  return (
    <View style={s.header}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="뒤로" style={s.icon}><Ionicons name="chevron-back" size={24} color={D.ink} /></Pressable>
      <Text style={[X.h3, { flex: 1, textAlign: 'center' }]} numberOfLines={1}>{title}</Text>
      <View style={s.icon}>{right}</View>
    </View>
  );
}

export function Button({ label, onPress, tone = 'dark', disabled }: { label: string; onPress: () => void; tone?: 'dark' | 'line'; disabled?: boolean }) {
  const dark = tone === 'dark';
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [s.btn, dark ? { backgroundColor: D.ink } : { borderWidth: 1, borderColor: '#cfd3dc', backgroundColor: D.white }, disabled && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}>
      <Text style={{ fontFamily: F, fontSize: 16, fontWeight: '600', color: dark ? D.white : D.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Thumb({ p, size = 64, tint = D.bg }: { p: Item; size?: number; tint?: string }) {
  const uri = p.image_url ?? imageUrl(p.list_no);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.22, backgroundColor: tint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Image source={{ uri: size <= 120 ? uri.replace('/img/f/', '/img/t/') : uri }} style={{ width: size * 0.8, height: size * 0.8, mixBlendMode: 'multiply' }} contentFit="contain" transition={150} accessibilityLabel={p.name} />
    </View>
  );
}

export function ItemRow({ p, onPress, right, note, selected }: { p: Item; onPress?: () => void; right?: ReactNode; note?: string; selected?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityState={{ selected }} style={({ pressed }) => [s.row, pressed && { backgroundColor: D.bg }]}>
      <Thumb p={p} />
      <View style={{ flex: 1 }}>
        <Text style={X.cap}>{p.brand}</Text>
        <Text style={[X.body, { fontWeight: '500' }]} numberOfLines={2}>{p.name}</Text>
        {!!note && <Text style={X.cap}>{note}</Text>}
        {!p.hasData && <Text style={X.cap}>성분 정보 준비 중</Text>}
      </View>
      {right}
    </Pressable>
  );
}

export const Loading = () => <View style={s.center}><ActivityIndicator color={D.ink} /><Text style={X.small}>성분표를 불러오고 있어요</Text></View>;
export const Failed = () => <View style={s.center}><Text style={[X.body, { textAlign: 'center' }]}>성분표를 불러오지 못했어요.{'\n'}새로고침해 주세요.</Text></View>;
export const Note = ({ children }: { children: ReactNode }) => <Text style={[X.cap, { paddingHorizontal: 20 }]}>{children}</Text>;

/** 보고서 각주처럼 기관·문서 이름·날짜로 적는 출처 */
export function Sources({ list }: { list: string[] }) {
  return (
    <View style={{ borderLeftWidth: 2, borderColor: '#cfd3dc', paddingLeft: 12, gap: 4 }}>
      <Text style={[X.cap, { color: D.sub, fontWeight: '600' }]}>근거 자료</Text>
      {list.map((t) => <Text key={t} style={[X.cap, { color: D.sub }]}>{t}</Text>)}
    </View>
  );
}

/** 결론 상자와 겹쳐 보이지 않도록 상자 없이 원료별 목록으로 보여준다 */
export function Cautions({ list }: { list: Caution[] }) {
  if (!list.length) return null;
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 36 }}>
      <Text style={X.h2}>먹기 전에 알아두세요</Text>
      {list.map((c, i) => (
        <View key={c.name} style={{ paddingVertical: 18, gap: 10, borderTopWidth: i ? 1 : 0, borderColor: D.line }}>
          <Text style={X.h3}>{c.name}</Text>
          {c.points.map((t) => (
            <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: D.ink, marginTop: 9 }} />
              <Text style={[X.body, { flex: 1 }]}>{t}</Text>
            </View>
          ))}
        </View>
      ))}
      <Sources list={[...new Set(list.flatMap((c) => c.sources))]} />
    </View>
  );
}

const s = StyleSheet.create({
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: D.white },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 10 },
  center: { paddingVertical: 80, alignItems: 'center', gap: 12 },
});
