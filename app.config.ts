import type { ExpoConfig } from 'expo/config';

// Quem compilar com outra conta Apple pode trocar o identificador sem editar o código.
const bundleId = process.env.CINESHELF_BUNDLE_ID ?? 'com.cineshelf.app';
const appGroup = `group.${bundleId}`;

const config: ExpoConfig = {
  name: 'CineShelf',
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
      backgroundColor: '#0B0B0D',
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
      { backgroundColor: '#0B0B0D', image: './assets/images/splash.png', imageWidth: 120 },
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
