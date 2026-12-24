import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './controls';
import { color, GUTTER, space, type } from './theme';
import { SheetToaster } from './toaster';

export function useClose(): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

export function SheetHeader({ title }: { title: string }) {
  const { top } = useSafeAreaInsets();
  const close = useClose();
  return (
    <>
      <View style={[styles.header, { paddingTop: Math.max(top, 14) + 4 }]}>
        <Text style={[type.h1, { flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
          {title}
        </Text>
        <IconButton icon="close" label="Fechar" onPress={close} />
      </View>
      <SheetToaster />
    </>
  );
}

/** Tela de formulário: cabeçalho, rolagem e teclado sob controle. */
export function FormScreen({ title, children }: { title: string; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title={title} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={[styles.content, { paddingBottom: bottom + space.xl }]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingBottom: 12 },
  content: { paddingHorizontal: GUTTER, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
