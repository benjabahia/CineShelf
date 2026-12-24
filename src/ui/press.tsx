import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { tap } from './haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Quanto o elemento encolhe ao toque. */
  to?: number;
}

/** Base de tudo que é tocável: encolhe de leve e responde com vibração. */
export function Press({ children, style, to = 0.96, onPress, disabled, ...rest }: Props) {
  const scale = useSharedValue(1);
  const still = useReducedMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={() => !still && scale.set(withSpring(to, SPRING))}
      onPressOut={() => scale.set(withSpring(1, SPRING))}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      style={[style, disabled && { opacity: 0.45 }, animated]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
