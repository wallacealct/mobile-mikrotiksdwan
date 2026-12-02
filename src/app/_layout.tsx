import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { createQueryClient } from '@/api/queryClient';
import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { loadLanguagePreference } from '@/i18n';
import { listenNotificationTaps } from '@/push/handler';
import { AppThemeProvider, useAppTheme } from '@/theme/ThemeContext';

SplashScreen.preventAutoHideAsync().catch(() => {
  // já escondida (ex.: fast refresh)
});

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    loadLanguagePreference().finally(() => setLanguageReady(true));
  }, []);

  // Se a fonte falhar, segue com a fonte do sistema.
  const ready = (fontsLoaded || !!fontError) && languageReady;

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider>
          <AuthProvider>
            <RootNavigator ready={ready} />
          </AuthProvider>
        </AppThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator({ ready }: { ready: boolean }) {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const { scheme, colors } = useAppTheme();
  const loading = !ready || status === 'loading';

  useEffect(() => {
    if (!loading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loading]);

  // Toque numa notificação push: abre a lista de alertas e atualiza os dados.
  // (Tela de detalhe `alert/[id]` é da fase 3; por ora o alerta aparece na lista.)
  useEffect(() => {
    if (status !== 'signedIn') return;
    return listenNotificationTaps(() => {
      void queryClient.invalidateQueries();
      router.navigate('/');
    });
  }, [status, queryClient]);

  const navTheme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.brand,
        background: colors.bg,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [scheme, colors]);

  if (loading) {
    // A splash nativa continua visível enquanto isto não termina.
    return null;
  }

  const signedIn = status === 'signedIn';

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
