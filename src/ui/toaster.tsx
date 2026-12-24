import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hideToast, useToast } from '@/state/toast';
import { Press } from './press';
import { color, GUTTER, TAB_BAR, type } from './theme';

/** Aviso das telas comuns, sobre a barra de abas. */
export function Toaster() {
  const { bottom } = useSafeAreaInsets();
  return <Notice style={[styles.host, { bottom: bottom + TAB_BAR + 14 }]} />;
}

/**
 * Aviso das telas modais. No iOS elas são janelas nativas que cobrem o `Toaster`,
 * então o aviso precisa estar dentro delas. No topo, o teclado também não o esconde.
 */
export function SheetToaster() {
  return Platform.OS === 'ios' ? <Notice style={styles.sheet} /> : null;
}

function Notice({ style }: { style: StyleProp<ViewStyle> }) {
  const toast = useToast();
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={style}>
      <Animated.View
        key={toast.id}
        entering={FadeInDown.duration(220)}
        exiting={FadeOutDown.duration(160)}
        style={styles.toast}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        <Text style={[type.label, { color: color.onLight, flexShrink: 1 }]}>{toast.text}</Text>
        {toast.action && (
          <Press
            hitSlop={12}
            onPress={() => {
              toast.action!.run();
              hideToast();
            }}
          >
            <Text style={[type.label, { color: '#B4331A' }]}>{toast.action.label}</Text>
          </Press>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  sheet: { alignItems: 'center', paddingHorizontal: GUTTER, paddingBottom: 12 },
  toast: {
    maxWidth: 480,
    flexDirection: 'row',
    gap: 18,
    alignItems: 'center',
    backgroundColor: color.light,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
});
