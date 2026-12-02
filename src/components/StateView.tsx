import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useAppTheme } from '@/theme/ThemeContext';
import { spacing } from '@/theme/tokens';

type Props = {
  kind: 'loading' | 'error' | 'empty';
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Estado de carregando / erro / vazio, como o painel de status do PWA. */
export function StateView({ kind, title, hint, actionLabel, onAction }: Props) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      {kind === 'loading' ? <ActivityIndicator size="large" color={colors.brand} /> : null}
      <AppText variant="subtitle" style={styles.center}>
        {title}
      </AppText>
      {hint ? (
        <AppText muted style={styles.center}>
          {hint}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  center: { textAlign: 'center' },
  action: { marginTop: spacing.md, alignSelf: 'center' },
});
