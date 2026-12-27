import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { D } from '@/lib/design';
import { track } from '@/lib/track';

export default function RootLayout() {
  useEffect(() => { track('app_open', { v: 'dual1' }); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: D.line }}>
      <View style={{ flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 520 : undefined, alignSelf: 'center', backgroundColor: D.white }}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, title: '두알', contentStyle: { backgroundColor: D.white } }} />
      </View>
    </View>
  );
}
