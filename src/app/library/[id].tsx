import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Share, Text, View } from 'react-native';
import { inviteMessage } from '@/core/sync/invite';
import type { Member } from '@/core/sync/remote';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toastError } from '@/state/toast';
import { confirm } from '@/ui/confirm';
import { Button, Chip } from '@/ui/controls';
import { FormScreen, useClose } from '@/ui/screen';
import { color, space, type } from '@/ui/theme';

const ROLE = { owner: 'Criou a biblioteca', editor: 'Adiciona e remove', viewer: 'Só vê' } as const;

export default function LibraryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const close = useClose();
  const library = useApp().libraries.find((l) => l.id === id);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setMembers(await app.remote.members(id));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!library) {
    return (
      <FormScreen title="Biblioteca">
        <Text style={type.body}>Você não tem mais acesso a esta biblioteca.</Text>
      </FormScreen>
    );
  }
  const owner = library.role === 'owner';

  const invite = async () => {
    setBusy(true);
    try {
      const code = await app.remote.createInvite(id, role);
      const text = inviteMessage(library.name, { code, server: app.account.currentServer });
      setMessage(text);
      await Share.share({ message: text }).catch(() => undefined);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const change = (action: Promise<void>) => void action.then(load, toastError);
  const leave = async () => {
    const ok = await confirm(
      owner ? 'Excluir biblioteca?' : 'Sair da biblioteca?',
      owner
        ? 'Ela será apagada para todos os participantes. Não dá para desfazer. As estantes pessoais não mudam.'
        : 'Você deixa de ver os títulos dela. Sua estante pessoal não muda.',
      owner ? 'Excluir' : 'Sair',
    );
    if (ok) await app.leaveLibrary(library).then(close, toastError);
  };

  return (
    <FormScreen title={library.name}>
      <Text style={type.h2}>Pessoas</Text>
      {error && <Text style={[type.small, { color: color.accent }]}>{error}</Text>}
      {!members && !error && <ActivityIndicator color={color.light} />}
      {members?.map((m) => (
        <View key={m.userId} style={{ gap: 10, backgroundColor: color.surface, borderRadius: 16, padding: space.md }}>
          <View>
            <Text style={type.label}>{m.isMe ? `${m.name} (você)` : m.name}</Text>
            <Text style={type.small}>{ROLE[m.role]}</Text>
          </View>
          {owner && !m.isMe && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip
                label={m.role === 'editor' ? 'Deixar só ver' : 'Permitir editar'}
                onPress={() => change(app.remote.setRole(id, m.userId, m.role === 'editor' ? 'viewer' : 'editor'))}
              />
              <Chip label="Remover" onPress={() => change(app.remote.removeMember(id, m.userId))} />
            </View>
          )}
        </View>
      ))}

      {owner && (
        <>
          <Text style={[type.h2, { marginTop: space.sm }]}>Convidar</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip label="Pode editar" selected={role === 'editor'} onPress={() => setRole('editor')} />
            <Chip label="Só ver" selected={role === 'viewer'} onPress={() => setRole('viewer')} />
          </View>
          <Button label="Gerar convite" icon="paper-plane-outline" busy={busy} onPress={() => void invite()} />
          <Text style={type.tiny}>O convite vale por 7 dias, para até 5 pessoas. Envie só para quem você conhece.</Text>
          {message && (
            <Text selectable style={[type.small, { color: color.light, backgroundColor: color.surface, borderRadius: 14, padding: space.md }]}>
              {message}
            </Text>
          )}
        </>
      )}
      <Button
        label={owner ? 'Excluir biblioteca' : 'Sair da biblioteca'}
        kind="danger"
        onPress={() => void leave()}
        style={{ marginTop: space.lg }}
      />
    </FormScreen>
  );
}
