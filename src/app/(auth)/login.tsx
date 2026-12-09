import { CameraView, useCameraPermissions } from 'expo-camera';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { getApiUrl } from '@/api/endpoints';
import { loginErrorKey, useAuth } from '@/auth/AuthContext';
import { parseLoginQr } from '@/auth/qr';
import { useAppTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { loginWithCode } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();

  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  // Trava síncrona: a câmera dispara onBarcodeScanned várias vezes por segundo, e o código é de
  // uso único. Só o primeiro QR lido vira requisição; o resto é ignorado até "tentar de novo".
  const locked = useRef(false);

  async function handleScanned(raw: string) {
    if (locked.current) return;
    locked.current = true;
    setErrorKey(null);
    try {
      const code = parseLoginQr(raw, getApiUrl());
      setLoading(true);
      await loginWithCode(code);
      // O guard do layout raiz leva para (app) quando a sessão existe.
    } catch (error) {
      setErrorKey(loginErrorKey(error));
      setLoading(false);
    }
  }

  function retry() {
    setErrorKey(null);
    locked.current = false;
  }

  function renderBody() {
    if (Platform.OS === 'web') {
      return (
        <AppText muted style={styles.center}>
          {t('auth.webUnsupported')}
        </AppText>
      );
    }

    if (!permission) {
      return <ActivityIndicator color={colors.brand} />;
    }

    if (!permission.granted) {
      return (
        <View style={styles.permission}>
          <AppText variant="bodyBold" style={styles.center}>
            {t('auth.cameraPermissionTitle')}
          </AppText>
          <AppText muted style={styles.center}>
            {t('auth.cameraPermissionBody')}
          </AppText>
          {permission.canAskAgain ? (
            <Button label={t('auth.grantPermission')} onPress={() => void requestPermission()} />
          ) : (
            <Button label={t('auth.openSettings')} onPress={() => void Linking.openSettings()} />
          )}
        </View>
      );
    }

    const scanning = !loading && !errorKey;
    return (
      <View style={styles.scanner}>
        <View style={[styles.cameraFrame, { borderColor: colors.border }]}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanning ? (result) => void handleScanned(result.data) : undefined}
          />
          {loading ? (
            <View style={styles.overlay}>
              <ActivityIndicator color="#FFFFFF" size="large" />
            </View>
          ) : null}
        </View>

        {errorKey ? (
          <View
            style={[styles.error, { backgroundColor: colors.dangerSoft }]}
            accessibilityLiveRegion="assertive"
            accessibilityRole="alert">
            <AppText variant="label" color={colors.danger}>
              {t(errorKey)}
            </AppText>
          </View>
        ) : (
          <AppText variant="small" muted style={styles.center}>
            {loading ? t('auth.signingIn') : t('auth.scanHint')}
          </AppText>
        )}

        {errorKey ? <Button label={t('common.retry')} onPress={retry} /> : null}
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.brand}>
            <View style={[styles.logo, { backgroundColor: colors.brand }]}>
              <SymbolView
                name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
                tintColor={colors.onBrand}
                size={30}
              />
            </View>
            <AppText variant="title" accessibilityRole="header">
              {t('common.appName')}
            </AppText>
            <AppText muted style={styles.center}>
              {t('auth.subtitle')}
            </AppText>
          </View>

          {renderBody()}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  brand: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  logo: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  permission: { gap: spacing.md },
  scanner: { gap: spacing.md },
  cameraFrame: {
    width: '100%',
    aspectRatio: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  error: { borderRadius: radius.sm, padding: spacing.md },
});
