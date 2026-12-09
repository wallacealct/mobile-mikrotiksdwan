import { Redirect } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';

/**
 * Destino do link `alertmonitor://qr-login?...` (quando o QR é lido pela câmera do sistema em vez
 * do app). Só encaminha para a tela de leitura: NUNCA troca o código sozinho, senão qualquer
 * página/QR poderia logar a vítima na conta de outra pessoa.
 */
export default function QrLoginRedirect() {
  const { status } = useAuth();
  return <Redirect href={status === 'signedIn' ? '/' : '/login'} />;
}
