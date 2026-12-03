import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { loginErrorKey, useAuth } from '@/auth/AuthContext';
import { useAppTheme } from '@/theme/ThemeContext';
import { fonts, radius, spacing } from '@/theme/tokens';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const { login } = useAuth();
  const passwordRef = useRef<TextInputInstance>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  async function handleSubmit() {
    if (loading) return;
    if (!email.trim() || !password) {
      setErrorKey('auth.fieldsRequired');
      return;
    }
    setErrorKey(null);
    setLoading(true);
    try {
      await login(email, password);
      // O guard do layout raiz leva para (app) quando a sessão existe.
    } catch (error) {
      setErrorKey(loginErrorKey(error));
      setLoading(false);
    }
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.surface2, borderColor: colors.border, color: colors.text },
  ];

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.bg }]}>
      {/* Android 15+ é borda a borda: a janela não redimensiona com o teclado, então o padding
          vale nas duas plataformas (sem ele o teclado cobre o campo da senha). */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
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

            <View style={styles.field}>
              <AppText variant="label">{t('auth.email')}</AppText>
              <TextInput
                style={inputStyle}
                value={email}
                onChangeText={setEmail}
                placeholder={t('auth.emailPlaceholder')}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="next"
                editable={!loading}
                accessibilityLabel={t('auth.email')}
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
            </View>

            <View style={styles.field}>
              <AppText variant="label">{t('auth.password')}</AppText>
              <View>
                <TextInput
                  ref={passwordRef}
                  style={[inputStyle, styles.passwordInput]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={t('auth.passwordPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="go"
                  editable={!loading}
                  accessibilityLabel={t('auth.password')}
                  onSubmitEditing={handleSubmit}
                />
                <Pressable
                  style={styles.eye}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}>
                  <SymbolView
                    name={
                      showPassword
                        ? { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }
                        : { ios: 'eye', android: 'visibility', web: 'visibility' }
                    }
                    tintColor={colors.textMuted}
                    size={22}
                  />
                </Pressable>
              </View>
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
            ) : null}

            <Button
              label={loading ? t('auth.signingIn') : t('auth.signIn')}
              onPress={handleSubmit}
              loading={loading}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  field: { gap: spacing.xs },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
  passwordInput: { paddingRight: 48 },
  eye: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  error: { borderRadius: radius.sm, padding: spacing.md },
});
