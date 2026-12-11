import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { C, T } from '@/lib/theme';
import { imageUrl, priceInfo, won, type Product } from '@/lib/supabase';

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

// 고화질 사진(/img/f 640px)은 목록처럼 작게 그릴 땐 가벼운 /img/t(240px)로 바꿔 쓴다
const sized = (url: string, size: number) => (size <= 120 ? url.replace('/img/f/', '/img/t/') : url);

export function ProductThumb({ p, size = 72 }: { p: Product; size?: number }) {
  return (
    <Image
      source={{ uri: sized(p.image_url ?? imageUrl(p.list_no), size) }}
      style={{ width: size, height: size, borderRadius: 10, backgroundColor: C.bg }}
      contentFit="contain"
      cachePolicy="memory-disk"
      transition={150}
      recyclingKey={String(p.id)}
      accessibilityLabel={p.name}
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
        <Price p={p} />
      </View>
      {right}
    </Pressable>
  );
}

export function Price({ p, big }: { p: Product; big?: boolean }) {
  const { list, sale, pct, best } = priceInfo(p);
  if (sale == null) return <Text style={T.small}>가격 준비 중</Text>;
  return (
    <View style={{ gap: 2 }}>
      {pct > 0 && <Text style={[T.caption, { textDecorationLine: 'line-through' }]}>{won(list)}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        {pct > 0 && <Text style={{ color: C.red, fontWeight: '800', fontSize: big ? 22 : 16 }}>{pct}%</Text>}
        <Text style={{ color: C.ink, fontWeight: '800', fontSize: big ? 24 : 16 }}>{won(sale)}</Text>
      </View>
      {big && best != null ? (
        <View style={s.best}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={{ color: C.greenDark, fontSize: 14, fontWeight: '700' }}>최대 혜택가</Text>
            <Text style={{ color: C.greenDark, fontSize: 20, fontWeight: '800' }}>{won(best)}</Text>
          </View>
          <Text style={T.caption}>첫 주문 1회 · 오픈 쿠폰 1만 원 적용 시 (주문 전체에 1장)</Text>
        </View>
      ) : (
        <Text style={s.badge}>오픈 쿠폰 1만 원</Text>
      )}
    </View>
  );
}

export type RefRow = { ingredient: string; amount: number; unit: string; daily_ref: number | null; daily_upper: number | null; pct: number | null; ref_note: string | null; form?: string | null; source?: 'mfds' | 'dsld'; ref_kind?: 'nutrient' | 'range' };

const fmt = (n: number, unit: string) => (unit === 'CFU' ? `${(n / 1e8).toLocaleString('ko-KR')}억 CFU` : `${n.toLocaleString('ko-KR')}${unit}`);

/** 화해처럼: 성분별로 하루 기준 대비 얼마나 채우는지 막대로 */
export function IngredientBars({ rows }: { rows: RefRow[] }) {
  return (
    <View style={{ gap: 12 }}>
      {rows.map((r) => {
        const over = r.daily_upper != null && r.amount > r.daily_upper;
        const pct = r.pct ?? null;
        const color = over ? C.red : pct != null && pct >= 100 ? C.green : '#7fd8b6';
        return (
          <View key={r.ingredient + r.unit} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[T.body, { fontWeight: '600' }]}>{r.ingredient}</Text>
              <Text style={T.body}>
                {fmt(r.amount, r.unit)}
                {pct != null && <Text style={{ fontWeight: '800', color: over ? C.red : C.greenDark }}>{`  ${pct}%`}</Text>}
              </Text>
            </View>
            {pct != null ? (
              <View style={s.track}>
                <View style={[s.fill, { width: `${Math.min(pct, 100)}%`, backgroundColor: color }]} />
              </View>
            ) : (
              <Text style={T.caption}>하루 기준치가 없는 원료예요</Text>
            )}
            {over && <Text style={{ color: C.red, fontSize: 12, fontWeight: '700' }}>하루 상한({fmt(r.daily_upper!, r.unit)})을 넘어요</Text>}
          </View>
        );
      })}
    </View>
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
  best: { marginTop: 8, padding: 12, borderRadius: 10, backgroundColor: C.greenLight, gap: 2 },
  badge: { alignSelf: 'flex-start', marginTop: 4, fontSize: 11, fontWeight: '700', color: C.greenDark, borderWidth: 1, borderColor: C.green, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  track: { height: 8, borderRadius: 4, backgroundColor: C.bg, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  bottom: { padding: 16, paddingBottom: 24, gap: 8, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.white },
});
