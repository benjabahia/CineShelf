import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { restoreBackup, shareBackup } from '@/services/backup';
import { deleteModel, downloadModel, MODEL_MB, speechReady, speechSupported } from '@/services/speech';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { Button, Field } from '@/ui/controls';
import { FormScreen } from '@/ui/screen';
import { space, type } from '@/ui/theme';

export default function Settings() {
  const router = useRouter();
  const { hasTmdbKey, account } = useApp();
  const [key, setKey] = useState('');
  const [url, setUrl] = useState(app.account.currentServer?.url ?? '');
  const [serverKey, setServerKey] = useState(app.account.currentServer?.key ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [voice, setVoice] = useState(speechReady);
  const [progress, setProgress] = useState(0);

  const run = (name: string, action: () => Promise<string | null>) => async () => {
    setBusy(name);
    try {
      const message = await action();
      if (message) toast(message);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <FormScreen title="Ajustes">
      <Text style={type.h2}>TMDB</Text>
      <Text style={type.small}>
        {hasTmdbKey
          ? 'Sua chave está funcionando neste aparelho.'
          : 'Crie uma conta gratuita no TMDB, abra Configurações, API, e copie o Token de Leitura da API.'}
      </Text>
      <Field
        placeholder={hasTmdbKey ? 'Trocar a chave' : 'Token de leitura ou chave de API'}
        value={key}
        onChangeText={setKey}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        label="Salvar chave"
        busy={busy === 'key'}
        disabled={!key.trim()}
        onPress={() =>
          void run('key', async () => {
            await app.saveTmdbKey(key);
            setKey('');
            return 'Chave conferida e salva';
          })()
        }
      />
      {!hasTmdbKey && (
        <Button label="Abrir página da chave" kind="quiet" onPress={() => void Linking.openURL('https://www.themoviedb.org/settings/api')} />
      )}

      <Text style={[type.h2, { marginTop: space.lg }]}>Reels recebidos</Text>
      <Button label="Ver pendentes e histórico" kind="quiet" onPress={() => router.push('/history')} />
      {Platform.OS === 'ios' && <Button label="Teste da IA do iPhone" kind="quiet" onPress={() => router.push('/lab')} />}

      {speechSupported && (
        <>
          <Text style={[type.h2, { marginTop: space.lg }]}>Ouvir os vídeos</Text>
          <Text style={type.small}>
            {voice
              ? 'Vídeos compartilhados são transcritos neste aparelho. O áudio nunca sai dele.'
              : `O modelo de voz (${MODEL_MB} MB, gratuito) é baixado sozinho no primeiro Reel que precisar do áudio. Se preferir, baixe agora no Wi-Fi.`}
          </Text>
          <Button
            label={
              busy === 'voice' ? `Baixando ${Math.round(progress * 100)}%` : voice ? 'Apagar modelo de voz' : 'Baixar modelo de voz'
            }
            kind="quiet"
            disabled={busy === 'voice'}
            onPress={() =>
              void run('voice', async () => {
                if (voice) await deleteModel();
                else await downloadModel(setProgress);
                setVoice(speechReady());
                return voice ? 'Modelo apagado' : 'Modelo de voz pronto';
              })()
            }
          />
        </>
      )}

      <Text style={[type.h2, { marginTop: space.lg }]}>Backup</Text>
      <Text style={type.small}>
        Sua estante pessoal fica só neste aparelho. Exporte um arquivo antes de trocar de celular ou apagar o app.
      </Text>
      <Button
        label="Exportar"
        kind="quiet"
        busy={busy === 'export'}
        onPress={() =>
          void run('export', async () => {
            await shareBackup(app.store);
            return null;
          })()
        }
      />
      <Button
        label="Importar"
        kind="quiet"
        busy={busy === 'import'}
        onPress={() =>
          void run('import', async () => {
            const added = await restoreBackup(app.store);
            if (added === null) return null;
            await app.refresh();
            return added === 1 ? '1 título restaurado' : `${added} títulos restaurados`;
          })()
        }
      />

      <Text style={[type.h2, { marginTop: space.lg }]}>Servidor de sincronização</Text>
      <Text style={type.small}>
        {account
          ? 'Para trocar de servidor, saia da conta primeiro.'
          : 'Só é preciso para bibliotecas compartilhadas. Use um projeto gratuito do Supabase. Quem recebe um convite não precisa preencher.'}
      </Text>
      {!account && (
        <>
          <Field
            placeholder="https://seu-projeto.supabase.co"
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Field placeholder="Chave publicável" value={serverKey} onChangeText={setServerKey} autoCapitalize="none" autoCorrect={false} />
          <Button
            label="Salvar servidor"
            kind="quiet"
            busy={busy === 'server'}
            onPress={() =>
              void run('server', async () => {
                const server = { url: url.trim().replace(/\/+$/, ''), key: serverKey.trim() };
                await app.saveServer(server.url || server.key ? server : null);
                return 'Servidor salvo';
              })()
            }
          />
        </>
      )}

      <View style={{ marginTop: space.lg, gap: 10 }}>
        <Image
          source={require('../../assets/images/tmdb.svg')}
          style={{ width: 130, height: 17 }}
          contentFit="contain"
          contentPosition="left"
          accessibilityLabel="TMDB"
        />
        <Text style={type.tiny}>
          Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB. Dados de streaming fornecidos pelo JustWatch.
        </Text>
      </View>
    </FormScreen>
  );
}
