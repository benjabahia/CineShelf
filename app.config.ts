import type { ExpoConfig } from 'expo/config';

// Quem compilar com outra conta Apple pode trocar o identificador sem editar o código.
const bundleId = process.env.CINESHELF_BUNDLE_ID ?? 'com.cineshelf.app';
const appGroup = `group.${bundleId}`;

/** Amarelo do logotipo, tirado de assets/brand/acervo-original.png. */
const brandYellow = '#FFD93B';

const config: ExpoConfig = {
  name: 'Acervo',
  // O app nasceu como CineShelf. Estes nomes internos não mudam: trocá-los perderia a estante instalada.
  slug: 'cineshelf',
  version: '1.0.0',
  scheme: 'cineshelf',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0B0B0D',
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: bundleId,
    supportsTablet: false,
    appleTeamId: process.env.APPLE_TEAM_ID,
    entitlements: { 'com.apple.security.application-groups': [appGroup] },
    infoPlist: {
      CineShelfAppGroup: appGroup,
      CFBundleDevelopmentRegion: 'pt-BR',
      NSSpeechRecognitionUsageDescription: 'Para ouvir, no próprio aparelho, o nome de filmes e séries nos Reels que você compartilha.',
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: bundleId,
    adaptiveIcon: {
      backgroundColor: brandYellow,
      foregroundImage: './assets/images/android-foreground.png',
      monochromeImage: './assets/images/android-monochrome.png',
    },
  },
  web: { output: 'single', bundler: 'metro', favicon: './assets/images/favicon.png' },
  plugins: [
    ['expo-router', { asyncRoutes: { web: false } }],
    'expo-font',
    'expo-image',
    'expo-sqlite',
    'expo-sharing',
    'expo-web-browser',
    ['expo-status-bar', { style: 'light' }],
    [
      'expo-splash-screen',
      {
        // Desenho completo, com a frase e fora do centro de propósito. O PNG é transparente: o amarelo
        // vem só do fundo da tela, então não há emenda em nenhum formato de aparelho.
        backgroundColor: brandYellow,
        image: './assets/images/splash.png',
        // iPhone: o quadro do desenho ocupa toda a largura da tela, como na imagem original.
        ios: { enableFullScreenImage_legacy: true, resizeMode: 'contain' },
        // Android: o sistema recorta a abertura em um círculo de 192 dp; com 220 o texto inteiro cabe nele.
        android: { imageWidth: 220 },
      },
    ],
    // Precisa vir antes de expo-notifications: o último registrado roda primeiro.
    './plugins/with-local-notifications',
    ['expo-notifications', { color: '#F6F0E4' }],
    // O seletor do sistema não exige permissão para a galeria inteira.
    ['expo-image-picker', { cameraPermission: false, microphonePermission: false }],
    '@bacons/apple-targets',
    ['./plugins/with-app-group', { appGroup }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
