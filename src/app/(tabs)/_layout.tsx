import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, Tabs } from 'expo-router';
import { Image } from 'expo-image';
import { GlassTabBar } from '@/components/GlassTabBar';
import { Pressable, Text, View, type ColorValue } from 'react-native';
import { useCart } from '@/lib/cart';
import { C } from '@/lib/theme';

function Brand() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Image source={require('../../../assets/logo.png')} style={{ width: 30, height: 30, borderRadius: 8 }} accessibilityLabel="김약사 로고" />
      <Text style={{ fontSize: 22, fontWeight: '800', color: C.green }}>김약사</Text>
    </View>
  );
}

function CartButton() {
  const { items } = useCart();
  return (
    <Link href="/cart" asChild>
      <Pressable accessibilityLabel={`장바구니 ${items.length}개`} style={{ paddingHorizontal: 16 }} hitSlop={8}>
        <Ionicons name="bag-outline" size={24} color={C.ink} />
        {items.length > 0 && (
          <View style={{ position: 'absolute', right: 8, top: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
            <Text style={{ color: C.white, fontSize: 11, fontWeight: '700' }}>{items.length}</Text>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

type IconName = keyof typeof Ionicons.glyphMap;
function icon(name: IconName) {
  const TabIcon = ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={(focused ? name : `${name}-outline`) as IconName} size={22} color={color as string} />
  );
  return TabIcon;
}

// 하단 탭은 메인 화면(홈·카테고리·물어보기·좋아요·마이)에서만 보이고, 상세·장바구니·주문 등은 Stack 화면이라 숨겨짐
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        sceneStyle: { backgroundColor: C.white },
        headerRight: () => <CartButton />,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontSize: 20, fontWeight: '800', color: C.ink },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '홈', headerTitle: () => <Brand />, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="search" options={{ title: '카테고리', headerTitle: '검색', tabBarIcon: icon('grid') }} />
      <Tabs.Screen name="ask" options={{ title: '물어보기', headerTitle: '김약사 AI 상담', tabBarIcon: icon('chatbubbles') }} />
      <Tabs.Screen name="likes" options={{ title: '좋아요', tabBarIcon: icon('heart') }} />
      <Tabs.Screen name="my" options={{ title: '마이', tabBarIcon: icon('person') }} />
    </Tabs>
  );
}
