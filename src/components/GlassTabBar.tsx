import { BlurView } from 'expo-blur';
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '@/lib/theme';

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** 떠 있는 탭바 높이 + 여백. 탭 화면의 스크롤 하단 여백으로 쓴다 */
export const TAB_SPACE = 96;

/** 애플 리퀴드 글래스 느낌의 떠 있는 바텀 탭 (화해 스타일) */
export function GlassTabBar({ state, descriptors, navigateToTab }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={s.shadow}>
        <BlurView intensity={60} tint="light" style={s.bar}>
          <View style={s.tint} pointerEvents="none" />
          {state.routes.map((route, i) => {
            const { options } = descriptors[route.key];
            const focused = state.index === i;
            const color = focused ? C.ink : '#5f6864';
            const label = typeof options.title === 'string' ? options.title : route.name;
            const onPress = () => {
              if (!focused) navigateToTab(route.key);
            };
            return (
              <Pressable key={route.key} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} style={s.item}>
                {focused && <View style={s.bubble} pointerEvents="none" />}
                {options.tabBarIcon?.({ focused, color, size: 22 })}
                <Text style={[s.label, { color, fontWeight: focused ? '700' : '500' }]}>{label}</Text>
              </Pressable>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

const glassWeb = Platform.OS === 'web' ? ({ backdropFilter: 'blur(24px) saturate(180%)', WebkitBackdropFilter: 'blur(24px) saturate(180%)' } as object) : {};

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  shadow: {
    width: '100%',
    maxWidth: 488,
    borderRadius: 34,
    shadowColor: '#0b2a20',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  bar: {
    flexDirection: 'row',
    height: 68,
    borderRadius: 34,
    overflow: 'hidden',
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.9)',
    ...glassWeb,
  },
  tint: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.55)' },
  item: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center', gap: 2 },
  bubble: { position: 'absolute', left: 2, right: 2, top: 0, bottom: 0, borderRadius: 29, backgroundColor: 'rgba(17,17,17,0.07)' },
  label: { fontSize: 11 },
});
