import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toastError } from '@/state/toast';
import { AccountForm } from '@/ui/account-form';
import { confirm } from '@/ui/confirm';
import { Button } from '@/ui/controls';
import { FormScreen, useClose } from '@/ui/screen';
import { type } from '@/ui/theme';

export default function AccountScreen() {
  const router = useRouter();
  const close = useClose();
  const { account, syncConfigured } = useApp();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    const ok = await confirm(
      'Sair da conta?',
      account?.email
        ? 'As bibliotecas compartilhadas saem deste aparelho e voltam quando você entrar de novo. Sua estante pessoal continua aqui.'
        : 'Esta conta não tem e-mail, então não será possível voltar a ela. Você perde o acesso às bibliotecas compartilhadas. Sua estante pessoal continua aqui.',
      'Sair',
    );
    if (!ok) return;
    setBusy(true);
    try {
      await app.signOut();
      close();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  if (account) {
    return (
      <FormScreen title={account.name}>
        <Text style={type.small}>
          {account.email ?? 'Conta sem e-mail. Ela existe só neste aparelho e se perde se o app for apagado.'}
        </Text>
        <Button label="Sair da conta" kind="danger" busy={busy} onPress={() => void signOut()} />
      </FormScreen>
    );
  }
  if (!syncConfigured) {
    return (
      <FormScreen title="Antes de começar">
        <Text style={type.body}>
          A biblioteca compartilhada precisa de um servidor gratuito do Supabase, que fica na sua conta. O passo a passo está em
          docs/SUPABASE.md, no projeto.
        </Text>
        <Button label="Configurar servidor" onPress={() => router.replace('/settings')} />
        <Button label="Tenho um convite" kind="quiet" onPress={() => router.replace('/convite')} />
      </FormScreen>
    );
  }
  return (
    <FormScreen title="Sua conta">
      <AccountForm onDone={close} />
    </FormScreen>
  );
}
