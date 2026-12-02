// Texto do "Compartilhar" do card, no mesmo formato do executeShareAlertDetails do PWA.
import { formatAlertDate, getAlertTitle, getCategoryLabelKey, type Alert } from '@/domain/alerts';

type Translate = (key: string) => string;

export const SHARE_READ_MORE_URL = 'https://mikrotiksdwan.com';

export function buildShareContent(
  alert: Alert,
  t: Translate,
  locale: string,
): { title: string; message: string } {
  const title = getAlertTitle(alert, t);
  const lines = [
    `${t('share.alertId')}: ${alert.id}`,
    `${t('share.titleLabel')}: ${title}`,
    `${t('share.startDate')}: ${formatAlertDate(alert.date_start, locale)}`,
    `${t('share.company')}: ${alert.company_name ?? ''}`,
    `${t('share.category')}: ${t(getCategoryLabelKey(alert.category))}`,
  ];
  if (alert.description && alert.description !== title) {
    lines.push(`${t('share.description')}: ${alert.description}`);
  }
  return {
    title: t('share.dialogTitle'),
    message: `${lines.join('\n')}\n\n${t('share.readMore')}: ${SHARE_READ_MORE_URL}`,
  };
}
