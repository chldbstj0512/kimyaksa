import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { CartProvider } from '@/lib/cart';
import { C } from '@/lib/theme';
import { track } from '@/lib/track';

export default function RootLayout() {
  useEffect(() => {
    track('app_open');
  }, []);
  return (
    <CartProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: C.ink,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: C.white },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="product/[id]" options={{ title: '제품 상세' }} />
        <Stack.Screen name="cart" options={{ title: '장바구니' }} />
        <Stack.Screen name="login" options={{ title: '로그인', presentation: 'modal' }} />
        <Stack.Screen name="chat" options={{ title: '김약사' }} />
        <Stack.Screen name="order" options={{ title: '주문/결제' }} />
        <Stack.Screen name="done" options={{ title: '안내', headerBackVisible: false }} />
        <Stack.Screen name="admin" options={{ title: '약사 콘솔' }} />
      </Stack>
    </CartProvider>
  );
}
