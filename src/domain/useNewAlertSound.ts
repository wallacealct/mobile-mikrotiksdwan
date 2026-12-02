import { useAudioPlayer } from 'expo-audio';
import { useEffect, useRef } from 'react';

import type { Alert } from '@/domain/alerts';
import { detectNewAlerts, type AlertIdBaseline } from '@/domain/newAlerts';

// Mesmo arquivo do PWA (public/assets/audio/new-alert.mp3).
const NEW_ALERT_SOUND = require('../../assets/sounds/new-alert.mp3');

/**
 * Toca o som quando aparece um alerta com id que não estava na busca anterior.
 * Não toca na primeira carga nem logo após trocar o filtro (a base é zerada, como no PWA).
 * Só roda com a tela montada; o polling já para com o app em segundo plano.
 */
export function useNewAlertSound(alerts: readonly Alert[] | undefined, filterKey: string, enabled: boolean) {
  const player = useAudioPlayer(NEW_ALERT_SOUND);
  const baseline = useRef<AlertIdBaseline>(null);
  const baselineKey = useRef(filterKey);

  useEffect(() => {
    if (baselineKey.current !== filterKey) {
      baselineKey.current = filterKey;
      baseline.current = null;
    }
    if (!alerts) return;
    const { newIds, baseline: next } = detectNewAlerts(baseline.current, alerts);
    baseline.current = next;
    if (newIds.length > 0 && enabled) {
      try {
        player.seekTo(0).catch(() => {});
        player.play();
      } catch {
        // som é conveniência: falhar em silêncio
      }
    }
  }, [alerts, filterKey, enabled, player]);
}
