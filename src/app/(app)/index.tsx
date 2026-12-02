import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlertCard } from '@/components/AlertCard';
import { AppText } from '@/components/AppText';
import { FilterSheet } from '@/components/FilterSheet';
import { SegmentedControl } from '@/components/SegmentedControl';
import { StateView } from '@/components/StateView';
import { isDismissed, type Alert } from '@/domain/alerts';
import type { AlertFilters } from '@/domain/filters';
import { buildShareContent } from '@/domain/share';
import { useAlerts, useToggleAlert } from '@/domain/useAlerts';
import { useNewAlertSound } from '@/domain/useNewAlertSound';
import { useAlertPrefs } from '@/prefs/AlertPrefsContext';
import { useAppTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

type View_ = 'active' | 'dismissed';

export default function AlertsScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useAppTheme();
  const [view, setView] = useState<View_>('active');
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersKey, setFiltersKey] = useState(0);

  const { filters, setFilters, soundEnabled } = useAlertPrefs();
  const { companies, alerts, filtered, filterKey, filterActive } = useAlerts();
  const toggle = useToggleAlert(() => setActionError(true));
  useNewAlertSound(filtered, filterKey, soundEnabled);

  const visible = useMemo(() => {
    const list = filtered ?? [];
    return list.filter((a) => (view === 'dismissed' ? isDismissed(a) : !isDismissed(a)));
  }, [filtered, view]);

  const onRefresh = useCallback(async () => {
    setManualRefreshing(true);
    try {
      if (companies.isError) await companies.refetch();
      await alerts.refetch();
    } finally {
      setManualRefreshing(false);
    }
  }, [companies, alerts]);

  const onToggle = useCallback(
    (alert: Alert) => {
      setActionError(false);
      toggle.mutate({ id: alert.id, dismiss: !isDismissed(alert) });
    },
    [toggle],
  );

  const onShare = useCallback(
    async (alert: Alert) => {
      setShareError(false);
      const { title, message } = buildShareContent(alert, t, i18n.language);
      try {
        await Share.share({ title, message }, { dialogTitle: title, subject: title });
      } catch {
        setShareError(true);
      }
    },
    [t, i18n.language],
  );

  const applyFilters = useCallback(
    (next: AlertFilters) => {
      setFilters(next);
      setFiltersOpen(false);
    },
    [setFilters],
  );

  const updatedAt = alerts.dataUpdatedAt
    ? new Date(alerts.dataUpdatedAt).toLocaleTimeString(i18n.language, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const hasData = filtered !== undefined;
  const isLoading = !hasData && (companies.isPending || alerts.isPending) && !companies.isError && !alerts.isError;
  const isError = !hasData && (companies.isError || alerts.isError);
  const pendingId = toggle.isPending ? toggle.variables?.id : undefined;

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header" style={styles.flex}>
          {t('alerts.title')}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filterActive ? t('filters.openActive') : t('filters.open')}
          accessibilityState={{ disabled: !companies.isSuccess }}
          disabled={!companies.isSuccess}
          hitSlop={8}
          onPress={() => {
            setFiltersKey((k) => k + 1);
            setFiltersOpen(true);
          }}
          style={({ pressed }) => [
            styles.filterButton,
            {
              borderColor: filterActive ? colors.brand : colors.borderStrong,
              backgroundColor: filterActive ? colors.brandSoft : 'transparent',
            },
            (pressed || !companies.isSuccess) && { opacity: 0.6 },
          ]}>
          <SymbolView
            name={{
              ios: 'line.3.horizontal.decrease.circle',
              android: 'filter_list',
              web: 'filter_list',
            }}
            tintColor={filterActive ? colors.brand : colors.text}
            size={20}
          />
          <AppText variant="label" color={filterActive ? colors.brand : colors.text}>
            {t('filters.button')}
          </AppText>
          {filterActive ? <View style={[styles.dot, { backgroundColor: colors.brand }]} /> : null}
        </Pressable>
      </View>
      {filterActive ? (
        <AppText variant="small" color={colors.brand}>
          {t('filters.activeHint')}
        </AppText>
      ) : null}
      {hasData ? (
        <View style={styles.summary}>
          <AppText variant="label">
            {t(view === 'dismissed' ? 'alerts.dismissedCount' : 'alerts.activeCount', {
              count: visible.length,
            })}
          </AppText>
          {updatedAt ? (
            <AppText variant="small" muted>
              {t('alerts.updatedAt', { time: updatedAt })}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <SegmentedControl<View_>
        value={view}
        onChange={setView}
        options={[
          { value: 'active', label: t('alerts.viewActive') },
          { value: 'dismissed', label: t('alerts.viewDismissed') },
        ]}
      />
      {actionError ? (
        <View style={[styles.banner, { backgroundColor: colors.dangerSoft }]} accessibilityRole="alert">
          <AppText variant="label" color={colors.danger}>
            {t('alerts.actionError')}
          </AppText>
        </View>
      ) : null}
      {shareError ? (
        <View style={[styles.banner, { backgroundColor: colors.dangerSoft }]} accessibilityRole="alert">
          <AppText variant="label" color={colors.danger}>
            {t('share.error')}
          </AppText>
        </View>
      ) : null}
    </View>
  );

  let empty: ReactElement;
  if (isLoading) {
    empty = <StateView kind="loading" title={t('alerts.loading')} />;
  } else if (isError) {
    empty = (
      <StateView
        kind="error"
        title={t('alerts.error')}
        hint={t('alerts.errorHint')}
        actionLabel={t('common.retry')}
        onAction={onRefresh}
      />
    );
  } else if (view === 'dismissed') {
    empty = <StateView kind="empty" title={t('alerts.emptyDismissed')} />;
  } else {
    empty = <StateView kind="empty" title={t('alerts.emptyActive')} hint={t('alerts.emptyActiveHint')} />;
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.flex, { backgroundColor: colors.bg }]}>
      <FlatList
        data={visible}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <AlertCard
            alert={item}
            onToggle={onToggle}
            onShare={onShare}
            busy={String(pendingId) === String(item.id)}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        refreshControl={
          <RefreshControl
            refreshing={manualRefreshing}
            onRefresh={onRefresh}
            colors={[colors.brand]}
            tintColor={colors.brand}
          />
        }
      />
      <FilterSheet
        key={filtersKey}
        visible={filtersOpen}
        companies={companies.data ?? []}
        filters={filters}
        onApply={applyFilters}
        onClose={() => setFiltersOpen(false)}
      />
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 800, width: '100%', alignSelf: 'center' },
  header: { gap: spacing.md, marginBottom: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  banner: { borderRadius: radius.sm, padding: spacing.md },
  separator: { height: spacing.md },
});
