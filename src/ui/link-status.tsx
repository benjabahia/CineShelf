import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { phaseLabel } from '@/core/identify/messages';
import type { LinkMethod, SharedLink } from '@/core/types';
import { color, space, type } from './theme';

const DONE: Partial<Record<LinkMethod, string>> = {
  caption: 'Legenda lida',
  text: 'Texto analisado',
  ocr: 'Textos da tela lidos',
  speech: 'Áudio transcrito',
};

/** Feixe de projetor que percorre o quadro enquanto a análise acontece. */
function Projector() {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!still) x.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(x);
  }, [still, x]);
  const beam = useAnimatedStyle(() => ({ transform: [{ translateX: -40 + x.value * 170 }, { skewX: '-14deg' }] }));
  return (
    <View style={styles.frame} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Ionicons name="film-outline" size={44} color={color.faint} />
      <Animated.View style={[styles.beam, beam]} />
    </View>
  );
}

/** Mostra só o que já rodou e o que está rodando agora. */
export function LinkProgress({ link }: { link: SharedLink }) {
  const waiting = link.phase === 'queued';
  return (
    <View style={styles.center}>
      <Projector />
      <View style={{ gap: 10, alignItems: 'center' }} accessibilityLiveRegion="polite">
        {link.methods.map(
          (m) =>
            DONE[m] && (
              <Animated.View key={m} entering={FadeIn} style={styles.step}>
                <Ionicons name="checkmark" size={16} color={color.dim} />
                <Text style={type.small}>{DONE[m]}</Text>
              </Animated.View>
            ),
        )}
        <Text style={[type.h2, { textAlign: 'center' }]}>{phaseLabel(link)}</Text>
        <Text style={[type.small, { textAlign: 'center', maxWidth: 300 }]}>
          {waiting && link.error
            ? `${link.error} O Reel está guardado e a análise continua sozinha depois.`
            : 'O Reel já está guardado. Você pode fechar esta tela.'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.lg },
  frame: {
    width: 120,
    height: 180,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beam: { position: 'absolute', left: 0, top: -10, bottom: -10, width: 34, backgroundColor: 'rgba(246,240,228,0.13)' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
