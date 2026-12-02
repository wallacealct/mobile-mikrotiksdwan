import { Tabs } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';

import { AlertPrefsProvider } from '@/prefs/AlertPrefsContext';
import { useAppTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

export default function AppLayout() {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <AlertPrefsProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.brand,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarLabelStyle: { fontFamily: fonts.semibold },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.alerts'),
            tabBarIcon: ({ color, size }) => (
              <SymbolView
                name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
                tintColor={color}
                size={size}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t('tabs.settings'),
            tabBarIcon: ({ color, size }) => (
              <SymbolView
                name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }}
                tintColor={color}
                size={size}
              />
            ),
          }}
        />
      </Tabs>
    </AlertPrefsProvider>
  );
}
