import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { isWorking, methodsLabel, phaseLabel } from '@/core/identify/messages';
import { MISTAKE_LABEL, mistakePatterns } from '@/core/identify/mistakes';
import { ALGORITHM } from '@/core/identify/trace';
import type { SharedLink, Title } from '@/core/types';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { confirm } from '@/ui/confirm';
import { Button, Empty, IconButton } from '@/ui/controls';
import { Poster } from '@/ui/poster';
import { Press } from '@/ui/press';
import { FormScreen } from '@/ui/screen';
import { color, space, type } from '@/ui/theme';

const when = (at: number) =>
  new Date(at).toLocaleString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const PAGE = 30;

export default function History() {
  const router = useRouter();
  const { links, working, pending, corrections } = useApp();
  const [titles, setTitles] = useState<Record<string, Title>>({});
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let alive = true;
    void Promise.all([...new Set(links.flatMap((l) => l.titleKeys))].map((k) => app.store.getTitle(k))).then((list) => {
      if (alive) setTitles(Object.fromEntries(list.flatMap((t) => (t ? [[t.key, t]] : []))));
    });
    return () => {
      alive = false;
    };
  }, [links]);

  const open = (url: string) => void Linking.openURL(url).catch(toastError);
  const review = (id: string) => router.push({ pathname: '/share', params: { id } });
  const rest = links.filter((l) => l.status !== 'pending');
  const correctedLinks = new Set(corrections.map((c) => c.linkId));

  return (
    <FormScreen title="Recebidos">
      {!links.length && <Empty title="Nenhum Reel ainda" text="Tudo o que você compartilhar com o CineShelf aparece aqui." />}
      {[...working, ...pending].map((l) => (
        <Waiting key={l.id} link={l} onReview={() => review(l.id)} onOpen={open} />
      ))}

      {rest.length > 0 && <Text style={[type.h2, { marginTop: space.sm }]}>Histórico</Text>}
      {rest.slice(0, limit).map((l) => {
        const found = l.titleKeys.flatMap((k) => titles[k] ?? []);
        const [first] = found;
        const name = found.map((t) => t.title).join(', ') || l.text || 'Reel sem título';
        const how = l.status === 'linked' ? methodsLabel(l) : '';
        return (
          <View key={l.id} style={styles.row}>
            <Press
              to={0.98}
              style={styles.main}
              onPress={() => (l.status === 'linked' ? review(l.id) : void app.reopenLink(l.id).then(() => review(l.id)))}
              accessibilityLabel={`${name}, ${phaseLabel(l)}`}
              accessibilityHint={l.status === 'linked' ? 'Abre para conferir ou corrigir' : 'Volta a analisar'}
            >
              {first ? (
                <Poster title={first.title} path={first.poster} width={44} />
              ) : (
                <View style={styles.blank}>
                  <Ionicons name="eye-off-outline" size={18} color={color.faint} />
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={type.label} numberOfLines={2}>
                  {name}
                </Text>
                <Text style={type.tiny}>{when(l.receivedAt)}</Text>
                <Text style={type.tiny}>
                  {[phaseLabel(l), how && `por ${how}`, correctedLinks.has(l.id) && 'corrigido por você'].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </Press>
            {l.url && <IconButton icon="open-outline" label="Abrir Reel" onPress={() => open(l.url!)} />}
          </View>
        );
      })}
      {rest.length > limit && <Button label="Mostrar mais" kind="quiet" onPress={() => setLimit(limit + PAGE)} />}

      {corrections.length > 0 && (
        <>
          <Text style={[type.h2, { marginTop: space.lg }]}>Suas correções</Text>
          <Text style={type.small}>
            Ajudam a reconhecer Reels parecidos. Ficam só neste aparelho e não afetam outras pessoas.
          </Text>
          {mistakePatterns(corrections, ALGORITHM).map((p) => (
            <Text key={p.type} style={type.tiny}>
              {p.count === 1 ? '1 vez' : `${p.count} vezes`}: {MISTAKE_LABEL[p.type]}
              {p.state === 'fixed' ? ' (não aconteceu mais nesta versão)' : p.state === 'returned' ? ' (tinha parado e voltou)' : ''}
            </Text>
          ))}
          {corrections.map((c) => (
            <View key={c.id} style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={type.label}>{c.right.title}</Text>
                <Text style={type.tiny}>
                  {c.kind === 'wrong' ? `No lugar de ${c.wrongTitle}` : c.kind === 'missed' ? 'Não tinha sido identificado' : 'Escolhido entre as opções'} ·{' '}
                  {when(c.createdAt)}
                </Text>
                <Text style={type.tiny} numberOfLines={1}>
                  “{c.text.replace(/\s+/g, ' ')}”
                </Text>
              </View>
              <IconButton
                icon="trash-outline"
                label={`Apagar correção de ${c.right.title}`}
                onPress={() => void app.forgetCorrection(c.id).then(() => toast('Correção apagada')).catch(toastError)}
              />
            </View>
          ))}
          <Button
            label="Apagar todas as correções"
            kind="danger"
            onPress={() =>
              void confirm('Apagar correções?', 'O app deixa de usar suas escolhas anteriores. A estante não muda.', 'Apagar')
                .then((yes) => (yes ? app.forgetCorrection() : undefined))
                .catch(toastError)
            }
          />
        </>
      )}
    </FormScreen>
  );
}

function Waiting({ link: l, onReview, onOpen }: { link: SharedLink; onReview: () => void; onOpen: (url: string) => void }) {
  const busy = isWorking(l);
  const names = l.suggestions.filter((s) => !s.incidental).map((s) => s.title.title);
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {busy && <ActivityIndicator size="small" color={color.dim} />}
        <Text style={[type.small, { color: color.light }]}>{phaseLabel(l)}</Text>
      </View>
      <Text style={type.label} numberOfLines={3}>
        {(l.phase === 'review' && names.slice(0, 5).join(', ')) || l.text || (l.media || l.ocr ? 'Imagem ou vídeo compartilhado' : 'Reel sem legenda')}
      </Text>
      <Text style={type.tiny}>
        {when(l.receivedAt)}
        {l.methods.length > 0 && ` · ${methodsLabel(l)}`}
      </Text>
      {l.error && <Text style={[type.tiny, { color: color.accent }]}>{l.error}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Button label={busy ? 'Acompanhar' : l.phase === 'review' ? 'Revisar' : 'Identificar'} onPress={onReview} />
        {l.url && <Button label="Ver Reel" kind="quiet" onPress={() => onOpen(l.url!)} />}
        <Button
          label="Ignorar"
          kind="quiet"
          onPress={() =>
            void app.dismissLink(l.id).then(() => toast('Reel ignorado', { label: 'Desfazer', run: () => void app.reopenLink(l.id) }))
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: 18, padding: space.md, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  blank: { width: 44, height: 66, borderRadius: 8, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
});
