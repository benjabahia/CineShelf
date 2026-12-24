import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import type { SharedLink } from '@/core/types';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { Button, Empty, IconButton } from '@/ui/controls';
import { FormScreen } from '@/ui/screen';
import { color, space, type } from '@/ui/theme';

const when = (at: number) => new Date(at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

export default function History() {
  const router = useRouter();
  const { pending, items } = useApp();
  const [links, setLinks] = useState<SharedLink[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    void (async () => {
      const all = await app.store.links();
      const entries = await Promise.all(
        [...new Set(all.flatMap((l) => l.titleKey ?? []))].map(async (k) => [k, (await app.store.getTitle(k))?.title ?? ''] as const),
      );
      setLinks(all);
      setNames(Object.fromEntries(entries));
    })();
  }, [pending, items]);

  const open = (url: string) => void Linking.openURL(url).catch(toastError);
  const rest = links.filter((l) => l.status !== 'pending');

  return (
    <FormScreen title="Reels recebidos">
      {!links.length && <Empty title="Nenhum Reel ainda" text="Tudo o que você compartilhar com o CineShelf aparece aqui." />}
      {pending.map((l) => (
        <View key={l.id} style={{ backgroundColor: color.surface, borderRadius: 18, padding: space.md, gap: 12 }}>
          <Text style={type.label} numberOfLines={3}>
            {l.text || 'Reel sem legenda'}
          </Text>
          <Text style={type.tiny}>Recebido em {when(l.receivedAt)}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Button label="Identificar" onPress={() => router.push({ pathname: '/share', params: { id: l.id } })} />
            {l.url && <Button label="Ver Reel" kind="quiet" onPress={() => open(l.url!)} />}
            <Button
              label="Ignorar"
              kind="quiet"
              onPress={() =>
                void app.dismissLink(l.id).then(() => toast('Reel ignorado', { label: 'Desfazer', run: () => void app.reopenLink(l.id) }))
              }
            />
          </View>
        </View>
      ))}
      {rest.length > 0 && <Text style={[type.h2, { marginTop: space.sm }]}>Histórico</Text>}
      {rest.map((l) => (
        <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name={l.status === 'linked' ? 'film' : 'eye-off-outline'} size={20} color={color.faint} />
          <View style={{ flex: 1 }}>
            <Text style={type.label} numberOfLines={1}>
              {(l.titleKey && names[l.titleKey]) || l.text || 'Reel ignorado'}
            </Text>
            <Text style={type.tiny}>{when(l.receivedAt)}</Text>
          </View>
          {l.url && <IconButton icon="open-outline" label="Abrir Reel" onPress={() => open(l.url!)} />}
          {l.status === 'dismissed' && <IconButton icon="arrow-undo" label="Voltar para pendentes" onPress={() => void app.reopenLink(l.id)} />}
        </View>
      ))}
    </FormScreen>
  );
}
