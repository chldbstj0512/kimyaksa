import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Btn } from '@/components/ui';
import { useCart } from '@/lib/cart';
import { T } from '@/lib/theme';

// 물어보기 탭: 대화는 장바구니 기준으로 시작되므로 진입 안내만
export default function Ask() {
  const { items } = useCart();
  return (
    <View style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 12 }}>
      <Text style={T.title}>영양제, 약사님께 물어보세요</Text>
      <Text style={T.small}>장바구니에 담은 영양제를 기준으로 겹치는 성분을 먼저 계산하고, 약사님께 전달해요.</Text>
      <Btn label={items.length ? '대화 시작하기' : '먼저 영양제 담으러 가기'} onPress={() => router.push(items.length ? '/chat' : '/search')} />
    </View>
  );
}
