import { useLocalSearchParams } from 'expo-router';
import { ChatScreen } from '@/components/ChatScreen';

// 장바구니 '겹치는 영양제 제외하기'(from=cart), 주문 완료, 마이에서 들어오는 상담 화면
export default function Chat() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <ChatScreen fromCart={from === 'cart'} />;
}
