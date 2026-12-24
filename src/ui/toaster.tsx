import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hideToast, useToast } from '@/state/toast';
import { Press } from './press';
import { color, TAB_BAR, type } from './theme';

export function Toaster() {
  const toast = useToast();
  const { bottom } = useSafeAreaInsets();
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: bottom + TAB_BAR + 14 }]}>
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
