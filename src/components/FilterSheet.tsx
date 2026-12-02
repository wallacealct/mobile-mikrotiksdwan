import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Company } from '@/api/endpoints';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import type { AlertCategory } from '@/domain/alerts';
import {
  FILTER_CATEGORIES,
  getEffectiveCompanyIds,
  getSubtypeOptions,
  pruneSubtypes,
  SUBTYPE_LABEL_KEYS,
  type AlertFilters,
} from '@/domain/filters';
import { useAppTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  companies: Company[];
  filters: AlertFilters;
  onApply: (filters: AlertFilters) => void;
  onClose: () => void;
};

/**
 * Modal "Filtrar notificações" (empresas, tipos, subtipos), como o #companyFilterModal do PWA.
 * O formulário guarda um rascunho: quem abre deve trocar a `key` a cada abertura para reiniciá-lo.
 */
export function FilterSheet({ visible, companies, filters, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.flex, { backgroundColor: colors.bg }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <AppText variant="subtitle" accessibilityRole="header">
            {t('filters.title')}
          </AppText>
        </View>
        <FilterForm companies={companies} filters={filters} onApply={onApply} onClose={onClose} />
      </SafeAreaView>
    </Modal>
  );
}

function FilterForm({ companies, filters, onApply, onClose }: Omit<Props, 'visible'>) {
  const { t } = useTranslation();
  const { colors } = useAppTheme();
  const availableIds = companies.map((c) => c.id);

  // Estado inicial = o que está valendo agora (empresas efetivas, não o valor cru salvo).
  const [companyIds, setCompanyIds] = useState<number[]>(() =>
    getEffectiveCompanyIds(filters.companyIds, availableIds),
  );
  const [categories, setCategories] = useState<AlertCategory[]>(filters.categories);
  const [subtypes, setSubtypes] = useState<number[]>(filters.subtypes);
  const [error, setError] = useState(false);

  const allCompanies = companyIds.length === availableIds.length && availableIds.length > 0;
  const subtypeOptions = getSubtypeOptions(categories);

  function toggleCompany(id: number) {
    setError(false);
    setCompanyIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAllCompanies() {
    setError(false);
    setCompanyIds(allCompanies ? [] : availableIds);
  }

  function toggleCategory(category: AlertCategory) {
    const next = categories.includes(category)
      ? categories.filter((c) => c !== category)
      : [...categories, category];
    setCategories(next);
    setSubtypes((prev) => pruneSubtypes(next, prev));
  }

  function toggleSubtype(value: number) {
    setSubtypes((prev) => (prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]));
  }

  function apply() {
    // A API exige pelo menos uma empresa (mesma validação do PWA).
    if (companyIds.length === 0) {
      setError(true);
      return;
    }
    onApply({
      companyIds: [...companyIds].sort((a, b) => a - b),
      categories,
      subtypes: pruneSubtypes(categories, subtypes),
    });
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title={t('filters.companies')}>
          <CheckRow label={t('filters.selectAll')} checked={allCompanies} onPress={toggleAllCompanies} strong />
          {companies.map((company) => (
            <CheckRow
              key={company.id}
              label={company.name}
              checked={companyIds.includes(company.id)}
              onPress={() => toggleCompany(company.id)}
            />
          ))}
        </Section>

        <Section title={t('filters.alertTypes')} hint={t('filters.allWhenEmpty')}>
          {FILTER_CATEGORIES.map((category) => (
            <CheckRow
              key={category}
              label={t(`categories.${category}`)}
              checked={categories.includes(category)}
              onPress={() => toggleCategory(category)}
            />
          ))}
        </Section>

        <Section title={t('filters.alertSubtypes')} hint={t('filters.allWhenEmpty')}>
          {subtypeOptions.map((option) => (
            <CheckRow
              key={option.value}
              label={`${t(`categories.${option.category}`)} - ${t(SUBTYPE_LABEL_KEYS[option.value])}`}
              checked={subtypes.includes(option.value)}
              onPress={() => toggleSubtype(option.value)}
            />
          ))}
        </Section>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
        {error ? (
          <AppText variant="label" color={colors.danger} accessibilityRole="alert">
            {t('filters.selectCompany')}
          </AppText>
        ) : null}
        <View style={styles.footerButtons}>
          <Button variant="outline" label={t('common.close')} onPress={onClose} style={styles.flex} />
          <Button label={t('filters.apply')} onPress={apply} style={styles.flex} />
        </View>
      </View>
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="label" muted>
        {title}
      </AppText>
      {hint ? (
        <AppText variant="small" muted>
          {hint}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

function CheckRow({
  label,
  checked,
  onPress,
  strong,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  strong?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View
        style={[
          styles.box,
          { borderColor: checked ? colors.brand : colors.borderStrong },
          checked && { backgroundColor: colors.brand },
        ]}>
        {checked ? (
          <SymbolView
            name={{ ios: 'checkmark', android: 'check', web: 'check' }}
            tintColor={colors.onBrand}
            size={14}
          />
        ) : null}
      </View>
      <AppText variant={strong ? 'bodyBold' : 'body'} style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, maxWidth: 800, width: '100%', alignSelf: 'center' },
  section: { borderWidth: 1, borderRadius: radius.md, padding: spacing.lg, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { borderTopWidth: 1, padding: spacing.lg, gap: spacing.sm },
  footerButtons: { flexDirection: 'row', gap: spacing.md },
});
