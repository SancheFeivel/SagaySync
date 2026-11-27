import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Fraunces_600SemiBold, Fraunces_700Bold, useFonts } from '@expo-google-fonts/fraunces';
import {
  AtkinsonHyperlegibleNext_400Regular, AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold, AtkinsonHyperlegibleNext_800ExtraBold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { StoreProvider } from '../lib/store';
import { Toast } from '../lib/ui';
import { C } from '../lib/theme';

// Keep the splash up until the fonts are ready, so text never flashes in the system font first.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  // The keys become the fontFamily names; they must match FONT in lib/theme.ts.
  const [loaded, error] = useFonts({
    Fraunces_600SemiBold, Fraunces_700Bold,
    AtkinsonHyperlegibleNext_400Regular, AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold, AtkinsonHyperlegibleNext_800ExtraBold,
  });
  const ready = loaded || !!error; // if a font fails to load, carry on with the system font
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="new-announcement" options={{ presentation: 'modal' }} />
          <Stack.Screen name="new-event" options={{ presentation: 'modal' }} />
          <Stack.Screen name="feedback" options={{ presentation: 'modal' }} />
          <Stack.Screen name="admin/group-edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="admin/officer-new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="group-look" options={{ presentation: 'modal' }} />
        </Stack>
        <Toast />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
