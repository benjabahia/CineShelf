import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode, Ref } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Press } from './press';
import { color, space, type } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Button({
  label,
  icon,
  onPress,
  kind = 'primary',
  busy,
  disabled,
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: 'primary' | 'quiet' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const ink = kind === 'primary' ? color.onLight : kind === 'danger' ? color.accent : color.light;
  return (
    <Press
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityState={{ busy, disabled }}
      style={[styles.button, kind === 'primary' ? styles.primary : styles.quiet, style]}
    >
      {busy ? <ActivityIndicator size="small" color={ink} /> : icon && <Ionicons name={icon} size={19} color={ink} />}
      <Text style={[type.label, { color: ink, flexShrink: 1 }]} numberOfLines={1}>
        {label}
      </Text>
    </Press>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  tint = color.light,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} hitSlop={6} to={0.88} style={[styles.icon, style]}>
      <Ionicons name={icon} size={21} color={tint} />
    </Press>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  const ink = selected ? color.onLight : color.light;
  return (
    <Press
      onPress={onPress}
      accessibilityState={{ selected: !!selected }}
      hitSlop={4}
      style={[styles.chip, selected && { backgroundColor: color.light }]}
    >
      {icon && <Ionicons name={icon} size={14} color={ink} />}
      <Text style={[styles.chipText, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
    </Press>
  );
}

export function Field({
  label,
  hint,
  icon,
  right,
  ref,
  ...input
}: TextInputProps & {
  label?: string;
  hint?: string;
  icon?: IconName;
  right?: ReactNode;
  ref?: Ref<TextInputInstance>;
}) {
  return (
    <View style={{ gap: space.xs }}>
      {label && <Text style={type.small}>{label}</Text>}
      <View style={styles.field}>
        {icon && <Ionicons name={icon} size={19} color={color.faint} />}
        <TextInput
          ref={ref}
          placeholderTextColor={color.faint}
          selectionColor={color.accent}
          keyboardAppearance="dark"
          accessibilityLabel={label ?? input.placeholder}
          {...input}
          style={styles.input}
        />
        {right}
      </View>
      {hint && <Text style={type.tiny}>{hint}</Text>}
    </View>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Text style={[type.h2, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.small, { textAlign: 'center', maxWidth: 300 }]}>{text}</Text>
      {children && <View style={{ marginTop: space.sm, gap: space.sm }}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 25,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primary: { backgroundColor: color.light },
  quiet: { backgroundColor: color.raised },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(32,32,36,0.85)',
  },
  chip: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: color.raised,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  field: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.line,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: color.light,
    fontSize: 16,
    paddingVertical: 13,
    ...Platform.select({ web: { outlineStyle: 'none' as never } }),
  },
  empty: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xl * 1.5 },
});
