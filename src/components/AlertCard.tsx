import { memo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import {
  formatAlertDate,
  getAlertTitle,
  getCategoryColor,
  getCategoryLabelKey,
  isDismissed,
  type Alert,
} from '@/domain/alerts';
import { useAppTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  alert: Alert;
  onToggle: (alert: Alert) => void;
  onShare: (alert: Alert) => void;
  busy?: boolean;
};

function AlertCardBase({ alert, onToggle, onShare, busy }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const stripe = getCategoryColor(alert.category, colors);
  const dismissed = isDismissed(alert);
  const title = getAlertTitle(alert, t);
  const date = formatAlertDate(alert.date_start, i18n.language);
  const toggleLabel = dismissed ? t('alerts.restore') : t('alerts.dismiss');

  // Arrastar para a esquerda revela a ação (dispensar na aba Ativos, voltar na aba Dispensados).
  const renderRightActions = () => (
    <View
      style={[styles.swipeAction, { backgroundColor: dismissed ? colors.info : colors.brand }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <AppText variant="label" color={dismissed ? colors.surface : colors.onBrand}>
        {toggleLabel}
      </AppText>
    </View>
  );

  const swipeRef = useRef<SwipeableMethods>(null);
  const onSwipeOpen = () => {
    swipeRef.current?.close();
    onToggle(alert);
  };

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      enabled={!busy}
      friction={1.5}
      // O swipe só assume o gesto depois de ~28 px na horizontal (padrão da lib: 10). Assim a
      // rolagem vertical, mesmo um pouco na diagonal, não é roubada e a lista não "trava".
      dragOffsetFromRight={-28}
      // Não há ação à esquerda: um valor alto impede o swipe de ativar ao arrastar para a direita.
      dragOffsetFromLeft={10_000}
      rightThreshold={80}
      overshootRight={false}
      renderRightActions={renderRightActions}
      onSwipeableOpen={onSwipeOpen}
      containerStyle={styles.swipeContainer}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
          dismissed && styles.dismissed,
        ]}>
        <View style={[styles.stripe, { backgroundColor: stripe }]} />
        <View style={styles.content}>
          <AppText variant="bodyBold">{title}</AppText>
          {date ? <AppText variant="small" muted>{date}</AppText> : null}
          {alert.company_name ? <AppText variant="small" muted>{alert.company_name}</AppText> : null}

          <View style={styles.footer}>
            <View style={styles.meta}>
              <View style={[styles.chip, { borderColor: stripe }]}>
                <AppText variant="label" color={stripe}>
                  {t(getCategoryLabelKey(alert.category))}
                </AppText>
              </View>
              <AppText variant="small" muted>
                {t('alerts.alertId', { id: alert.id })}
              </AppText>
            </View>
            <View style={styles.actions}>
              <Button
                compact
                variant="outline"
                label={t('share.action')}
                accessibilityLabel={`${t('share.action')}: ${title}`}
                onPress={() => onShare(alert)}
              />
              <Button
                compact
                variant="outline"
                loading={busy}
                label={toggleLabel}
                accessibilityLabel={`${toggleLabel}: ${title}`}
                onPress={() => onToggle(alert)}
              />
            </View>
          </View>
        </View>
      </View>
    </ReanimatedSwipeable>
  );
}

export const AlertCard = memo(AlertCardBase);

const styles = StyleSheet.create({
  swipeContainer: { borderRadius: radius.md },
  swipeAction: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  card: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dismissed: { opacity: 0.75 },
  stripe: { width: 5 },
  content: { flex: 1, padding: spacing.lg, gap: spacing.xs },
  footer: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  chip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
});
