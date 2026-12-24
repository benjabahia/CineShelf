import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Identification } from '@/core/share/identify';
import type { SharedLink, TitleKey, TitleSummary } from '@/core/types';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { Button } from '@/ui/controls';
import { success } from '@/ui/haptics';
import { LibrarySwitch } from '@/ui/library-switch';
import { Poster } from '@/ui/poster';
import { SheetHeader, useClose } from '@/ui/screen';
import { color, GUTTER, space, type } from '@/ui/theme';
import { TitleSearch } from '@/ui/title-search';

type Params = { id?: string; url?: string; text?: string };

interface Added {
  key: TitleKey;
  title: string;
  poster: string | null;
  repeated: boolean;
  libraryId: string;
}

/** Destino de cineshelf://share: aberto pela Share Extension (iOS) e pelo Sharesheet (Android). */
export default function Share() {
  const params = useLocalSearchParams<Params>();
  // Uma nova partilha com o app aberto reinicia a tela do zero.
  return <Receive key={params.id ?? params.url ?? params.text ?? 'vazio'} {...params} />;
}

function Receive({ id, url, text }: Params) {
  const router = useRouter();
  const close = useClose();
  const { libraryId, libraries, hasTmdbKey } = useApp();
  const [link, setLink] = useState<SharedLink | null>(null);
  const [found, setFound] = useState<Identification | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<TitleKey | null>(null);
  const [round, setRound] = useState(0);

  const add = async (t: Pick<TitleSummary, 'key' | 'title' | 'poster'>, to: SharedLink) => {
    setBusy(t.key);
    try {
      const target = app.snapshot.libraryId;
      const result = await app.addTitle(t.key, { link: to, libraryId: target });
      success();
      setAdded({ key: t.key, title: t.title, poster: t.poster, repeated: result === 'exists', libraryId: target });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const analyse = async (content: string, to: SharedLink) => {
    try {
      const result = await app.identify(content);
      if (result.certain) await add(result.certain, to);
      setFound(result);
      setProblem(null);
      return result;
    } catch (e) {
      setProblem((e as Error).message);
      setFound({ certain: null, matches: [], suggestedQuery: '' });
      return null;
    }
  };

  useEffect(() => {
    let alive = true;
    void (async () => {
      const received = await app.receiveShare({ id, url, text });
      if (!alive) return;
      setLink(received);
      const known = await app.knownTitle(received);
      if (!alive) return;
      if (known) {
        await app.store.resolveLink(received.id, 'linked', known.key);
        setAdded({ key: known.key, title: known.title, poster: known.poster, repeated: true, libraryId: app.snapshot.libraryId });
        await app.refresh();
        return;
      }
      await analyse(received.text, received);
    })().catch((e: Error) => alive && setProblem(e.message));
    return () => {
      alive = false;
    };
    // Roda uma vez por partilha: a chave do componente muda junto com o id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pasteCaption = async () => {
    if (!link) return;
    const caption = (await Clipboard.getStringAsync()).trim();
    if (!caption) return toast('Não há texto copiado.');
    setFound(null);
    const result = await analyse(caption, link);
    if (result && !result.matches.length) toast('Não achei um título nesse texto. Digite o nome.');
    setRound((r) => r + 1);
  };

  if (added) {
    const library = libraries.find((l) => l.id === added.libraryId);
    return (
      <Done
        added={added}
        libraryName={library?.name ?? 'sua estante'}
        onOpen={() => {
          close();
          router.push(`/title/${added.key}`);
        }}
        onClose={close}
        onAnother={(found?.matches.length ?? 0) > 1 ? () => setAdded(null) : null}
        onUndo={
          added.repeated
            ? null
            : async () => {
                await app.removeTitle(added.key, added.libraryId);
                if (link) await app.reopenLink(link.id);
                setFound({ certain: null, matches: found?.matches ?? [], suggestedQuery: '' });
                setAdded(null);
              }
        }
      />
    );
  }

  return (
    <View style={styles.root}>
      <SheetHeader title="Qual é o título?" />
      {!found && !problem ? (
        <View style={styles.center}>
          <ActivityIndicator color={color.light} />
          <Text style={type.small}>Procurando o título no texto do Reel…</Text>
        </View>
      ) : (
        <TitleSearch
          key={`${libraryId}-${round}`}
          autoFocus={!found?.matches.length && hasTmdbKey}
          suggestions={found?.matches.map((m) => m.title)}
          busyKey={busy}
          onPick={(t) => link && void add(t, link)}
          header={
            <View style={{ gap: space.md }}>
              <Text style={[type.small, problem ? { color: color.accent } : null]}>
                {problem ??
                  (found?.matches.length
                    ? 'O Reel já está guardado. Confirme o título ou busque outro.'
                    : 'O Reel já está guardado. O Instagram não enviou a legenda, então diga o nome.')}
              </Text>
              <LibrarySwitch inset={0} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {hasTmdbKey ? (
                  <Button label="Colar legenda" icon="clipboard-outline" kind="quiet" onPress={() => void pasteCaption()} />
                ) : (
                  <Button label="Configurar TMDB" icon="key-outline" onPress={() => router.push('/settings')} />
                )}
                <Button label="Decidir depois" kind="quiet" onPress={close} />
              </View>
            </View>
          }
        />
      )}
    </View>
  );
}

function Done({
  added,
  libraryName,
  onOpen,
  onClose,
  onAnother,
  onUndo,
}: {
  added: Added;
  libraryName: string;
  onOpen: () => void;
  onClose: () => void;
  /** Para Reels que citam vários títulos. */
  onAnother: (() => void) | null;
  onUndo: (() => Promise<void>) | null;
}) {
  const { bottom, top } = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.done, { paddingTop: top + space.lg, paddingBottom: bottom + space.lg }]}
    >
      <Animated.View entering={ZoomIn.springify().damping(17)}>
        <Poster title={added.title} path={added.poster} width={210} />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(160)} style={{ alignItems: 'center', gap: 6 }} accessibilityLiveRegion="polite">
        <Text style={[type.h1, { textAlign: 'center' }]}>{added.title}</Text>
        <Text style={[type.small, { textAlign: 'center' }]}>
          {added.repeated ? 'Já estava na sua coleção. O link do Reel foi guardado.' : `Adicionado em ${libraryName}.`}
        </Text>
      </Animated.View>
      <View style={{ alignSelf: 'stretch', gap: 10, maxWidth: 420, width: '100%', marginHorizontal: 'auto' }}>
        <Button label="Pronto" onPress={onClose} />
        {onAnother && <Button label="Adicionar outro deste Reel" kind="quiet" onPress={onAnother} />}
        <Button label="Ver detalhes" kind="quiet" onPress={onOpen} />
        {onUndo && <Button label="Não é este" kind="quiet" onPress={() => void onUndo().catch(toastError)} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  done: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: GUTTER },
});
