import { Image } from 'react-native';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { C, T } from '@/lib/theme';
import { imageUrl, priceOf, won, type Product } from '@/lib/supabase';

export function OpenBanner() {
  return (
    <View style={s.banner}>
      <Text style={s.bannerText}>오픈 준비 중 · 미리 담아보기 (실제 결제는 되지 않아요)</Text>
    </View>
  );
}

type BtnProps = { label: string; onPress?: () => void; kind?: 'primary' | 'outline' | 'ghost' | 'kakao'; disabled?: boolean; style?: ViewStyle };
export function Btn({ label, onPress, kind = 'primary', disabled, style }: BtnProps) {
  const bg = disabled ? C.line : kind === 'primary' ? C.green : kind === 'kakao' ? C.kakao : C.white;
  const fg = disabled ? C.muted : kind === 'primary' ? C.white : kind === 'kakao' ? '#191600' : kind === 'ghost' ? C.sub : C.greenDark;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: kind === 'outline' ? C.green : kind === 'ghost' ? C.line : bg, opacity: pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function ProductThumb({ p, size = 72 }: { p: Product; size?: number }) {
  return (
    <Image
      source={{ uri: p.image_url ?? imageUrl(p.list_no) }}
      style={{ width: size, height: size, borderRadius: 10, backgroundColor: C.bg }}
      resizeMode="contain"
    />
  );
}

export function ProductRow({ p, onPress, right, rank }: { p: Product; onPress?: () => void; right?: React.ReactNode; rank?: number }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.bg }]} accessibilityRole="button">
      <View style={{ width: 20, alignItems: 'center' }}>{rank != null && <Text style={[s.rank, rank > 3 && { color: C.muted }]}>{rank}</Text>}</View>
      <ProductThumb p={p} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={T.caption}>{p.brand}</Text>
        <Text style={[T.body, { fontWeight: '500' }]} numberOfLines={2}>{p.name}</Text>
        <Text style={[T.body, { fontWeight: '800', marginTop: 2 }]}>{won(priceOf(p))}</Text>
      </View>
      {right}
    </Pressable>
  );
}

export function BottomBar({ children }: { children: React.ReactNode }) {
  return <View style={s.bottom}>{children}</View>;
}

const s = StyleSheet.create({
  banner: { backgroundColor: C.greenLight, paddingVertical: 8, paddingHorizontal: 16 },
  bannerText: { color: C.greenDark, fontSize: 13, fontWeight: '500' },
  btn: { minHeight: 52, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontSize: 16, fontWeight: '700' },
  rank: { fontSize: 16, fontWeight: '800', color: C.green },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 14, paddingLeft: 8, paddingRight: 16, borderBottomWidth: 1, borderColor: C.line, alignItems: 'center', backgroundColor: C.white },
  bottom: { padding: 16, paddingBottom: 24, gap: 8, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.white },
});
