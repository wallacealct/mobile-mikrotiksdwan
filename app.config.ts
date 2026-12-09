import type { ExpoConfig } from 'expo/config';

// URL da API por ambiente. Produção por padrão; staging deve ser configurado à parte
// (nunca misturar ambientes). Não usar arquivos .env aqui.
const DEFAULT_API_URL = 'https://api-region1.mikrotiksdwan.com/api/';

const config: ExpoConfig = {
  name: 'Alert Monitor',
  slug: 'mobile-mikrotiksdwan',
  owner: 'wallacealct',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'alertmonitor',
  userInterfaceStyle: 'automatic',
  ios: {
    icon: './assets/images/icon.png',
    bundleIdentifier: 'com.mikrotiksdwan.alertmonitor',
    // Necessário para o texto da permissão da câmera sair no idioma do aparelho (ver `locales`).
    infoPlist: { CFBundleAllowMixedLocalizations: true },
  },
  // Textos nativos localizados (permissão da câmera no iOS). Gravados em InfoPlist.strings no prebuild.
  locales: {
    'pt-BR': './locales/pt-BR.json',
    en: './locales/en.json',
    es: './locales/es.json',
  },
  android: {
    // Identificador permanente na Play Store: igual no EAS (credenciais) e no app Android do Firebase.
    package: 'com.mikrotiksdwan.alertmonitor',
    // Config do cliente FCM (não é a chave privada; essa fica só nas credenciais do EAS).
    googleServicesFile: './google-services.json',
    adaptiveIcon: {
      backgroundColor: '#000000',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    // SPA: SecureStore/localStorage não existem em renderização no servidor.
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        // Fundo preto, como o ícone: o traço laranja não apareceria sobre fundo laranja.
        backgroundColor: '#000000',
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
      },
    ],
    'expo-secure-store',
    'expo-localization',
    'expo-font',
    // Só tocamos um som curto com o app aberto: sem microfone e sem reprodução em segundo plano.
    [
      'expo-audio',
      { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false },
    ],
    // Câmera só para ler o QR de login. Sem microfone. O texto iOS vem de `locales` (padrão em inglês).
    [
      'expo-camera',
      {
        cameraPermission: 'The app uses the camera to scan the login QR code.',
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    // Push remoto exige development build (o Expo Go no Android não recebe).
    // `icon`: silhueta branca e vazada (o Android pinta o ícone pequeno da barra com `color`).
    [
      'expo-notifications',
      { icon: './assets/images/notification-icon.png', color: '#FF7707', defaultChannel: 'alerts' },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    apiUrl: DEFAULT_API_URL,
    // Projeto EAS @wallacealct/mobile-mikrotiksdwan (criado com `eas init` em 02/12/2026).
    eas: { projectId: 'b88cc5e6-6b0a-4dec-830b-98b84a1817ab' },
  },
};

export default config;
