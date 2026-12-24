import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { buildInviteLink, formatCode, isServer, parseInvite } from '@/core/sync/invite';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { AccountForm } from '@/ui/account-form';
import { Button, Field } from '@/ui/controls';
import { success } from '@/ui/haptics';
import { FormScreen } from '@/ui/screen';
import { type } from '@/ui/theme';

/** Destino de cineshelf://convite. Também aceita a mensagem colada. */
export default function InviteScreen() {
  const router = useRouter();
  const { c, u, k } = useLocalSearchParams<{ c?: string; u?: string; k?: string }>();
  const { account, syncConfigured } = useApp();
  const [text, setText] = useState(
    c ? buildInviteLink({ code: c, server: isServer(u, k) ? { url: u!, key: k! } : null }) : '',
  );
  const [busy, setBusy] = useState(false);
  const invite = parseInvite(text);

  const server = invite?.server;
  const otherServer = !!server && server.url !== app.account.currentServer?.url;

  const connect = async () => {
    setBusy(true);
    try {
      await app.saveServer(server!);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const accept = async () => {
    setBusy(true);
    try {
      await app.acceptInvite(invite!);
      success();
      toast('Biblioteca adicionada');
      router.replace('/collection');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  let step;
  if (!invite) {
    step = (
      <Button
        label="Colar convite"
        icon="clipboard-outline"
        onPress={() => void Clipboard.getStringAsync().then((s) => (parseInvite(s) ? setText(s) : toast('O texto copiado não é um convite.')))}
      />
    );
  } else if (otherServer && account) {
    step = <Text style={type.body}>Este convite é de outro servidor. Saia da conta atual em Juntos, Minha conta, para usá-lo.</Text>;
  } else if (otherServer) {
    step = (
      <>
        <Text style={type.small}>
          Este convite usa o servidor {server.url.replace(/^https?:\/\//, '')}. Continue apenas se você conhece quem enviou.
        </Text>
        <Button label="Continuar" busy={busy} onPress={() => void connect()} />
      </>
    );
  } else if (!syncConfigured) {
    step = <Text style={type.body}>Este código não traz o servidor. Peça para a pessoa enviar a mensagem completa do convite.</Text>;
  } else if (!account) {
    step = <AccountForm onDone={() => undefined} />;
  } else {
    step = <Button label="Entrar na biblioteca" busy={busy} onPress={() => void accept()} />;
  }

  return (
    <FormScreen title="Convite">
      <Text style={type.small}>
        {invite ? `Código ${formatCode(invite.code)}` : 'Cole a mensagem que você recebeu, inteira, ou digite o código.'}
      </Text>
      {!c && <Field placeholder="Mensagem ou código" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} />}
      {step}
    </FormScreen>
  );
}
