import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toastError } from '@/state/toast';
import { Button, Empty, Field } from '@/ui/controls';
import { Press } from '@/ui/press';
import { color, GUTTER, space, TAB_BAR, type } from '@/ui/theme';

const ROLE = { owner: 'Você criou', editor: 'Você pode adicionar e remover', viewer: 'Você só pode ver' } as const;

export default function Together() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { libraries, account, syncing, syncError, lastSync } = useApp();
  const shared = libraries.filter((l) => l.shared);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const id = await app.createLibrary(name.trim());
      setName('');
      router.push(`/library/${id}`);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingTop: top + 12, paddingBottom: bottom + TAB_BAR + space.lg }]}
      refreshControl={
        <RefreshControl refreshing={syncing} onRefresh={() => void app.sync().catch(toastError)} tintColor={color.light} />
      }
    >
      <Text style={type.h1} accessibilityRole="header">
        Juntos
      </Text>
      {!account ? (
        <Empty
          title="Uma estante para dividir"
          text="Os títulos aparecem para todo mundo. O que você já assistiu e as suas notas continuam só seus."
        >
          <Button label="Começar" onPress={() => router.push('/account')} />
          <Button label="Tenho um convite" kind="quiet" onPress={() => router.push('/convite')} />
        </Empty>
      ) : (
        <>
          <Text style={type.small}>
            {syncError ?? (syncing ? 'Sincronizando…' : lastSync ? `Tudo em dia, ${account.name}.` : `Olá, ${account.name}.`)}
          </Text>
          {shared.map((l) => (
            <View key={l.id} style={styles.card}>
              <Press
                to={0.98}
                style={{ flex: 1, gap: 2 }}
                accessibilityLabel={`Abrir ${l.name}`}
                onPress={() => {
                  void app.selectLibrary(l.id);
                  router.navigate('/collection');
                }}
              >
                <Text style={type.h2}>{l.name}</Text>
                <Text style={type.small}>{ROLE[l.role]}</Text>
              </Press>
              <Press onPress={() => router.push(`/library/${l.id}`)} accessibilityLabel={`Pessoas em ${l.name}`} style={styles.people}>
                <Ionicons name="person-add-outline" size={20} color={color.light} />
              </Press>
            </View>
          ))}
          <Text style={[type.h2, { marginTop: space.md }]}>{shared.length ? 'Criar outra' : 'Criar a primeira'}</Text>
          <Field
            placeholder="Nome da biblioteca"
            value={name}
            onChangeText={setName}
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={() => name.trim() && void create()}
          />
          <Button label="Criar biblioteca" busy={busy} disabled={!name.trim()} onPress={() => void create()} />
          <Button label="Tenho um convite" kind="quiet" onPress={() => router.push('/convite')} />
          <Button
            label="Minha conta"
            kind="quiet"
            onPress={() => router.push('/account')}
            style={{ marginTop: space.md }}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, gap: 14, flexGrow: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.surface, borderRadius: 18, padding: 18 },
  people: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
});
