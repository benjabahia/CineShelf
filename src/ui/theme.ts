import { Platform, StyleSheet } from 'react-native';

export const color = {
  bg: '#0B0B0D',
  surface: '#151518',
  raised: '#202024',
  line: 'rgba(255,255,255,0.09)',
  /** Marfim: a luz do projetor. Texto e ação principal. */
  light: '#F6F0E4',
  dim: '#AAA499',
  faint: '#87827A',
  /** Coral: usado só para o que é afetivo (favorito, nota, destaque). */
  accent: '#FF6242',
  onLight: '#17150F',
  /** Amarelo do logotipo: só atrás da marca. */
  brand: '#FFD93B',
} as const;

export const space = { xs: 6, sm: 10, md: 16, lg: 24, xl: 36 } as const;
export const GUTTER = 20;
export const TAB_BAR = 58;
export const POSTER_RATIO = 1.5;

export const font = { display: 'Bricolage_800', title: 'Bricolage_600' } as const;

export const type = StyleSheet.create({
  hero: { fontFamily: font.display, fontSize: 34, lineHeight: 37, letterSpacing: -0.8, color: color.light },
  h1: { fontFamily: font.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: color.light },
  h2: { fontFamily: font.title, fontSize: 20, lineHeight: 25, letterSpacing: -0.2, color: color.light },
  body: { fontSize: 16, lineHeight: 24, color: color.light },
  small: { fontSize: 14, lineHeight: 20, color: color.dim },
  tiny: { fontSize: 12, lineHeight: 16, color: color.faint },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: color.light },
});

export const nativeDriver = Platform.OS !== 'web';
