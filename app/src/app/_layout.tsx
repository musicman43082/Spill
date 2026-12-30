import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { Shrikhand_400Regular } from '@expo-google-fonts/shrikhand/400Regular';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { AuthProvider } from '../auth';
import { configured } from '../supabase';
import { C, T } from '../ui';

SplashScreen.preventAutoHideAsync();
const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } });

export default function RootLayout() {
  const [fonts, fontError] = useFonts({
    Figtree: Figtree_400Regular,
    FigtreeBold: Figtree_800ExtraBold,
    Shrikhand: Shrikhand_400Regular,
  });
  const [stored, setStored] = useState(false);
  const onReady = useCallback(() => setStored(true), []);
  const ready = (fonts || !!fontError) && stored;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!configured) {
    if (fonts) SplashScreen.hideAsync();
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: C.white }}>
        <T v="h2">Not connected yet</T>
        <T>Add the Supabase address and publishable key to app/.env.local, then restart. See README.md.</T>
      </View>
    );
  }
  return (
    <QueryClientProvider client={client}>
      <AuthProvider onReady={onReady}>
        {ready && (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.white } }}>
            <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
            <Stack.Screen name="cook/[id]" options={{ gestureEnabled: false }} />
            <Stack.Screen name="new-dish" options={{ presentation: 'modal', gestureEnabled: false }} />
          </Stack>
        )}
      </AuthProvider>
    </QueryClientProvider>
  );
}
