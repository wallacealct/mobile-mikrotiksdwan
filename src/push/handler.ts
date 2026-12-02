// Comportamento das notificações push: em primeiro plano mostra o banner (o som é do polling,
// em expo-audio); ao tocar numa notificação, abre a lista de alertas e atualiza os dados.
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** `data` do push enviado pela API; valida antes de usar (vem de fora do app). */
export function parsePushData(data: unknown): { notificationId: string | null } {
  const raw = (data as { notification_id?: unknown } | null | undefined)?.notification_id;
  const id = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : null;
  return { notificationId: id };
}

/** Registra o listener de toque; devolve a função de limpeza. */
export function listenNotificationTaps(onTap: (notificationId: string | null) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    onTap(parsePushData(response.notification.request.content.data).notificationId);
  });
  return () => sub.remove();
}
