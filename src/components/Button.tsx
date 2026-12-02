import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/AppText';
import { useAppTheme } from '@/theme/ThemeContext';
import { radius } from '@/theme/tokens';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  compact,
  style,
  accessibilityLabel,
}: Props) {
  const { colors } = useAppTheme();
  const isPrimary = variant === 'primary';
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        isPrimary
          ? { backgroundColor: colors.brand }
          : { backgroundColor: 'transparent', borderColor: colors.borderStrong, borderWidth: 1 },
        (pressed || inactive) && { opacity: inactive ? 0.6 : 0.85 },
        style,
      ]}>
      <View style={styles.row}>
        {loading ? <ActivityIndicator size="small" color={isPrimary ? colors.onBrand : colors.brand} /> : null}
        <AppText
          variant={compact ? 'label' : 'bodyBold'}
          color={isPrimary ? colors.onBrand : colors.text}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 34, paddingHorizontal: 12, borderRadius: radius.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
