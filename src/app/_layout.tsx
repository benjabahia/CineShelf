import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { useFonts } from 'expo-font';
import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { onNotificationOpen } from '@/services/notify';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { Button, Empty } from '@/ui/controls';
import { color } from '@/ui/theme';
import { Toaster } from '@/ui/toaster';

// Abrir direto em /share ou /convite ainda deixa a estante por baixo.
export const unstable_settings = { anchor: '(tabs)' };

void SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: color.bg, card: color.bg, text: color.light, primary: color.light },
};

export default function RootLayout() {
  const { ready, fatal } = useApp();
  const [fontsLoaded, fontError] = useFonts({
    Bricolage_600: BricolageGrotesque_600SemiBold,
    Bricolage_800: BricolageGrotesque_800ExtraBold,
  });
  const visible = (ready || !!fatal) && (fontsLoaded || !!fontError);

  useEffect(() => {
    app.start().catch(() => undefined);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') app.onForeground().catch(() => undefined);
      else if (state === 'background') app.onBackground();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (visible) void SplashScreen.hideAsync();
  }, [visible]);

  useEffect(() => {
    // As rotas só existem depois que a estante abre.
    if (visible && ready) return onNotificationOpen((id) => router.push({ pathname: '/share', params: { id } }));
    return undefined;
  }, [visible, ready]);

  if (!visible) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  if (fatal) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, justifyContent: 'center' }}>
        <Empty title="Não foi possível abrir sua estante" text={fatal}>
          <Button label="Tentar de novo" onPress={() => void app.start().catch(() => undefined)} />
        </Empty>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="title/[key]" />
          <Stack.Screen name="share" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
          <Stack.Screen name="convite" options={{ presentation: 'modal' }} />
          <Stack.Screen name="account" options={{ presentation: 'modal' }} />
          <Stack.Screen name="history" options={{ presentation: 'modal' }} />
          <Stack.Screen name="lab" options={{ presentation: 'modal' }} />
          <Stack.Screen name="library/[id]" options={{ presentation: 'modal' }} />
        </Stack>
        <Toaster />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
