import { Link, Tabs } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useCart } from '@/lib/cart';
import { C } from '@/lib/theme';

function CartButton() {
  const { items } = useCart();
  return (
    <Link href="/cart" asChild>
      <Pressable accessibilityLabel="장바구니" style={{ paddingHorizontal: 16 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>장바구니 {items.length || ''}</Text>
      </Pressable>
    </Link>
  );
}

// 하단 탭은 메인 화면(홈·검색·물어보기·좋아요·마이)에서만 보이고, 상세·장바구니·주문 등은 Stack 화면이라 숨겨짐
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        headerRight: () => <CartButton />,
        headerShadowVisible: false,
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '홈', headerTitle: '김약사' }} />
      <Tabs.Screen name="search" options={{ title: '카테고리', headerTitle: '검색' }} />
      <Tabs.Screen name="ask" options={{ title: '물어보기', headerTitle: '물어보기' }} />
      <Tabs.Screen name="likes" options={{ title: '좋아요', headerTitle: '좋아요' }} />
      <Tabs.Screen name="my" options={{ title: '마이', headerTitle: '마이' }} />
    </Tabs>
  );
}
