import { useState } from 'react';
import { Text, View } from 'react-native';
import { app } from '@/state/app';
import { toastError } from '@/state/toast';
import { Button, Chip, Field } from './controls';
import { space, type } from './theme';

type Mode = 'quick' | 'create' | 'enter';
const MODES: { id: Mode; label: string }[] = [
  { id: 'quick', label: 'Só com o nome' },
  { id: 'create', label: 'Criar com e-mail' },
  { id: 'enter', label: 'Já tenho conta' },
];

export function AccountForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('quick');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const valid = (mode === 'enter' || name.trim()) && (mode === 'quick' || (email.includes('@') && password.length >= 6));
  const submit = async () => {
    setBusy(true);
    try {
      await app.withAccount((a) =>
        mode === 'quick'
          ? a.enterWithoutEmail(name.trim())
          : mode === 'create'
            ? a.signUp(name.trim(), email.trim(), password)
            : a.signIn(email.trim(), password),
      );
      onDone();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {MODES.map((m) => (
          <Chip key={m.id} label={m.label} selected={m.id === mode} onPress={() => setMode(m.id)} />
        ))}
      </View>
      {mode !== 'enter' && (
        <Field label="Como seu nome aparece para os outros" value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" />
      )}
      {mode !== 'quick' && (
        <>
          <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
          <Field
            label="Senha"
            hint="Pelo menos 6 caracteres."
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
          />
        </>
      )}
      {mode === 'quick' && (
        <Text style={type.small}>Mais rápido, mas a conta se perde se o app for apagado. Com e-mail você consegue voltar.</Text>
      )}
      <Button label="Continuar" busy={busy} disabled={!valid} onPress={() => void submit()} />
    </View>
  );
}
