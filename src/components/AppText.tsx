import { StyleSheet, Text, type TextProps } from 'react-native';

import { useAppTheme } from '@/theme/ThemeContext';
import { fonts } from '@/theme/tokens';

type Variant = 'title' | 'subtitle' | 'body' | 'bodyBold' | 'small' | 'label';

type Props = TextProps & {
  variant?: Variant;
  muted?: boolean;
  color?: string;
};

export function AppText({ variant = 'body', muted, color, style, ...rest }: Props) {
  const { colors } = useAppTheme();
  return (
    <Text
      {...rest}
      style={[
        styles[variant],
        { color: color ?? (muted ? colors.textMuted : colors.text) },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30 },
  subtitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  bodyBold: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
});
