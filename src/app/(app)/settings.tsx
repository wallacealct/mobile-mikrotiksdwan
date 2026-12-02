import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAuth } from '@/auth/AuthContext';
import { setLanguagePreference, SUPPORTED_LANGUAGES, type LanguagePreference } from '@/i18n';
import { isPushEnabled, registerForPush, setPushEnabled as applyPushEnabled } from '@/push/register';
import { POLL_INTERVAL_OPTIONS } from '@/prefs/alertPrefs';
import { useAlertPrefs } from '@/prefs/AlertPrefsContext';
import { getPref } from '@/prefs/storage';
import { useAppTheme, type ThemePreference } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { colors, preference, setPreference } = useAppTheme();
  const { session, logout } = useAuth();
  const { pollInterval, setPollInterval, soundEnabled, setSoundEnabled } = useAlertPrefs();
  const [language, setLanguage] = useState<LanguagePreference>('system');
  const [loggingOut, setLoggingOut] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);

  useEffect(() => {
    isPushEnabled().then(setPushEnabled);
  }, []);

  // Liga/desliga o push deste aparelho na API (upsert com `enabled`); não revoga a permissão do SO.
  function changePush(value: boolean) {
    setPushEnabled(value);
    void applyPushEnabled(value);
  }

  useEffect(() => {
    getPref('language').then((saved) => {
      if (saved && (SUPPORTED_LANGUAGES as readonly string[]).includes(saved)) {
        setLanguage(saved as LanguagePreference);
      }
    });
  }, []);

  function changeLanguage(value: LanguagePreference) {
    setLanguage(value);
    // Re-registra depois de salvar o idioma, para a API enviar o push no idioma novo.
    void setLanguagePreference(value).then(() => registerForPush());
  }

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }

  const section = [styles.section, { backgroundColor: colors.surface, borderColor: colors.border }];

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title" accessibilityRole="header">
          {t('settings.title')}
        </AppText>

        {session ? (
          <View style={section}>
            <AppText variant="label" muted>
              {t('settings.account')}
            </AppText>
            <AppText variant="bodyBold">{session.name}</AppText>
            <AppText muted>{session.email}</AppText>
          </View>
        ) : null}

        <View style={section}>
          <AppText variant="label" muted>
            {t('settings.language')}
          </AppText>
          <SegmentedControl<LanguagePreference>
            value={language}
            onChange={changeLanguage}
            options={[
              { value: 'system', label: t('settings.languageSystem') },
              ...SUPPORTED_LANGUAGES.map((lng) => ({ value: lng, label: t(`languages.${lng}`) })),
            ]}
          />
        </View>

        <View style={section}>
          <AppText variant="label" muted>
            {t('settings.theme')}
          </AppText>
          <SegmentedControl<ThemePreference>
            value={preference}
            onChange={setPreference}
            options={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'light', label: t('settings.themeLight') },
              { value: 'dark', label: t('settings.themeDark') },
            ]}
          />
        </View>

        <View style={section}>
          <AppText variant="label" muted>
            {t('settings.refreshInterval')}
          </AppText>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {POLL_INTERVAL_OPTIONS.map((ms) => {
              const selected = ms === pollInterval;
              const label =
                ms < 60_000
                  ? t('settings.intervalSeconds', { count: ms / 1000 })
                  : t('settings.intervalMinutes', { count: ms / 60_000 });
              return (
                <Pressable
                  key={ms}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setPollInterval(ms)}
                  style={[
                    styles.chip,
                    { borderColor: selected ? colors.brand : colors.borderStrong },
                    selected && { backgroundColor: colors.brand },
                  ]}>
                  <AppText variant="label" color={selected ? colors.onBrand : colors.text}>
                    {label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[section, styles.switchRow]}>
          <View style={styles.flex}>
            <AppText variant="bodyBold">{t('settings.sound')}</AppText>
            <AppText variant="small" muted>
              {t('settings.soundHint')}
            </AppText>
          </View>
          <Switch
            accessibilityLabel={t('settings.sound')}
            value={soundEnabled}
            onValueChange={setSoundEnabled}
            trackColor={{ true: colors.brand, false: colors.borderStrong }}
            thumbColor={colors.surface}
          />
        </View>

        <View style={[section, styles.switchRow]}>
          <View style={styles.flex}>
            <AppText variant="bodyBold">{t('settings.push')}</AppText>
            <AppText variant="small" muted>
              {t('settings.pushHint')}
            </AppText>
          </View>
          <Switch
            accessibilityLabel={t('settings.push')}
            value={pushEnabled}
            onValueChange={changePush}
            trackColor={{ true: colors.brand, false: colors.borderStrong }}
            thumbColor={colors.surface}
          />
        </View>

        <Button label={t('settings.logout')} onPress={handleLogout} loading={loggingOut} />

        <AppText variant="small" muted style={styles.version}>
          {t('settings.version', { version: Constants.expoConfig?.version ?? '' })}
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, maxWidth: 800, width: '100%', alignSelf: 'center' },
  section: { borderWidth: 1, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm },
  version: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
