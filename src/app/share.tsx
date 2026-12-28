import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isWorking } from '@/core/identify/messages';
import type { SharedLink, Title, TitleKey, TitleSummary } from '@/core/types';
import { canReadMedia, pickMedia } from '@/services/media';
import { speechReady } from '@/services/speech';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { Button } from '@/ui/controls';
import { success } from '@/ui/haptics';
import { LinkProgress } from '@/ui/link-status';
import { Poster } from '@/ui/poster';
import { SheetHeader, useClose } from '@/ui/screen';
import { SuggestionList } from '@/ui/suggestion-list';
import { color, GUTTER, space, type } from '@/ui/theme';
import { TitleSearch } from '@/ui/title-search';

type Params = { id?: string; url?: string; text?: string; ocr?: string };
type Replaced = { key: TitleKey; title: string };

/** Destino de cineshelf://share: aberto pela Share Extension (iOS) e pelo Sharesheet (Android). */
export default function Share() {
  const params = useLocalSearchParams<Params>();
  // Uma nova partilha com o app aberto reinicia a tela do zero.
  return <Receive key={params.id ?? params.url ?? params.text ?? 'vazio'} {...params} />;
}

/** A análise roda na fila do app; esta tela só acompanha e recebe decisões. */
function Receive({ id, url, text, ocr }: Params) {
  const { links } = useApp();
  const [linkId, setLinkId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [repeated, setRepeated] = useState(false);
  /** Título que o app tinha escolhido e a pessoa recusou. */
  const [replaced, setReplaced] = useState<Replaced | null>(null);
  const link = links.find((l) => l.id === linkId);

  useEffect(() => {
    let alive = true;
    void app
      .receiveShare({ id, url, text, ocr })
      .then((l) => {
        if (!alive) return;
        app.setViewing(l.id);
        setLinkId(l.id);
      })
      .catch((e: Error) => alive && setProblem(e.message));
    return () => {
      alive = false;
      app.setViewing(null);
    };
    // Roda uma vez por partilha: a chave do componente muda junto com o id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const linked = link?.status === 'linked';
  useEffect(() => {
    if (linked) success();
  }, [linked]);

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const confirm = (titles: TitleSummary[]) =>
    void act(async () => {
      const outcome = await app.confirmLink(link!.id, titles, replaced);
      setRepeated(outcome === 'exists');
      setSearching(false);
      setReplaced(null);
    });

  if (!link) {
    return (
      <View style={styles.root}>
        <SheetHeader title="Reel recebido" />
        {problem && <Text style={[type.small, styles.problem]}>{problem}</Text>}
      </View>
    );
  }
  if (link.status === 'linked') {
    return (
      <Done
        link={link}
        repeated={repeated || link.methods.includes('link')}
        onReject={(wrong) =>
          void act(async () => {
            setReplaced(wrong && { key: wrong.key, title: wrong.title });
            await app.rejectLink(link.id);
          })
        }
      />
    );
  }
  if (isWorking(link)) {
    return (
      <View style={styles.root}>
        <SheetHeader title="Identificando" />
        <LinkProgress link={link} />
      </View>
    );
  }

  const suggestions = link.suggestions.filter((s) => s.title.key !== replaced?.key);
  if (link.phase === 'review' && suggestions.length && !searching) {
    return (
      <View style={styles.root}>
        <SheetHeader title={link.isList ? 'Vários títulos' : 'É algum destes?'} />
        <SuggestionList
          suggestions={suggestions}
          multiple={link.isList}
          busy={busy}
          onConfirm={confirm}
          header={
            <Text style={[type.small, { marginBottom: 4 }]}>
              {link.isList
                ? 'Este Reel apresenta mais de um título. Os mais prováveis já estão marcados.'
                : 'A identificação ainda não é conclusiva. Toque no título certo para adicionar.'}
            </Text>
          }
          footer={
            <View style={{ gap: 10, marginTop: space.md }}>
              <Button label="Nenhum destes, buscar" icon="search" kind="quiet" onPress={() => setSearching(true)} />
              <MoreClues link={link} onBusy={act} />
            </View>
          }
        />
      </View>
    );
  }
  return <Unknown link={link} busy={busy} searching={searching} replaced={replaced} onPick={(t) => confirm([t])} onBusy={act} />;
}

/** Só o link chegou, ou nada foi reconhecido. */
function Unknown({
  link,
  busy,
  searching,
  replaced,
  onPick,
  onBusy,
}: {
  link: SharedLink;
  busy: boolean;
  searching: boolean;
  replaced: Replaced | null;
  onPick: (t: TitleSummary) => void;
  onBusy: (action: () => Promise<unknown>) => Promise<void>;
}) {
  const router = useRouter();
  const close = useClose();
  const { hasTmdbKey } = useApp();
  const [picked, setPicked] = useState<TitleKey | null>(null);
  const onlyLink = !link.text && !link.ocr && !link.speech && !link.media;
  const message =
    replaced
      ? `Certo, não é ${replaced.title}. Busque o título correto e o CineShelf aprende com a troca.`
      : link.phase === 'failed'
      ? (link.error ?? 'A análise falhou.')
      : onlyLink
        ? canReadMedia
          ? 'O Instagram enviou só o link, sem legenda nem vídeo. Tire um print do Reel e escolha aqui, ou diga o nome.'
          : 'O Instagram enviou só o link, sem legenda nem vídeo. Cole a legenda ou diga o nome.'
        : 'Não encontrei um título confiável neste conteúdo. O link continua guardado.';
  return (
    <View style={styles.root}>
      <SheetHeader title="Qual é o título?" />
      <TitleSearch
        autoFocus={searching && hasTmdbKey}
        busyKey={busy ? picked : null}
        onPick={(t) => {
          setPicked(t.key);
          onPick(t);
        }}
        header={
          <View style={{ gap: space.md }}>
            <Text style={[type.small, link.phase === 'failed' ? { color: color.accent } : null]}>{message}</Text>
            <MoreClues link={link} onBusy={onBusy} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {link.phase === 'failed' && <Button label="Tentar de novo" icon="refresh" onPress={() => void onBusy(() => app.retryLink(link.id))} />}
              {!hasTmdbKey && <Button label="Configurar TMDB" icon="key-outline" onPress={() => router.push('/settings')} />}
              <Button label="Decidir depois" kind="quiet" onPress={close} />
            </View>
          </View>
        }
      />
    </View>
  );
}

/** Outras fontes que a pessoa pode oferecer. Cada uma refaz a análise. */
function MoreClues({ link, onBusy }: { link: SharedLink; onBusy: (action: () => Promise<unknown>) => Promise<void> }) {
  const router = useRouter();
  const paste = async () => {
    const caption = (await Clipboard.getStringAsync()).trim();
    if (!caption) return toast('Não há texto copiado.');
    await app.addToLink(link.id, { text: caption });
  };
  const pick = async () => {
    const media = await pickMedia();
    if (media) await app.addToLink(link.id, { media });
  };
  const silent = link.media?.kind === 'video' && link.speech === null && !speechReady();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {canReadMedia && <Button label="Print ou vídeo" icon="image-outline" onPress={() => void onBusy(pick)} />}
        <Button label="Colar legenda" icon="clipboard-outline" kind="quiet" onPress={() => void onBusy(paste)} />
      </View>
      {silent && (
        <Text style={type.small} onPress={() => router.push('/settings')} accessibilityRole="link">
          O áudio não foi ouvido porque o modelo de voz ainda não foi baixado.{' '}
          <Text style={{ color: color.light, textDecorationLine: 'underline' }}>Baixar em Ajustes</Text>
        </Text>
      )}
    </View>
  );
}

function Done({ link, repeated, onReject }: { link: SharedLink; repeated: boolean; onReject: (wrong: Title | null) => void }) {
  const router = useRouter();
  const close = useClose();
  const { bottom, top } = useSafeAreaInsets();
  const [titles, setTitles] = useState<Title[]>([]);
  const keys = link.titleKeys.join();
  useEffect(() => {
    let alive = true;
    void Promise.all(keys.split(',').filter(Boolean).map((k) => app.store.getTitle(k as TitleKey))).then(
      (list) => alive && setTitles(list.filter((t): t is Title => t !== null)),
    );
    return () => {
      alive = false;
    };
  }, [keys]);

  const [first] = titles;
  const library = app.libraryFor(link);
  const place = library.shared ? `a ${library.name}` : 'à sua estante';
  const single = titles.length === 1;
  if (!first) return <View style={styles.root} />;
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.done, { paddingTop: top + space.lg, paddingBottom: bottom + space.lg }]}
    >
      <Animated.View entering={ZoomIn.springify().damping(17)} style={styles.posters}>
        {titles.slice(0, 6).map((t) => (
          <Poster key={t.key} title={t.title} path={t.poster} width={single ? 210 : 96} />
        ))}
      </Animated.View>
      <Animated.View entering={FadeIn.delay(160)} style={{ alignItems: 'center', gap: 6 }} accessibilityLiveRegion="polite">
        <Text style={[type.h1, { textAlign: 'center' }]}>{single ? first.title : `${titles.length} títulos`}</Text>
        <Text style={[type.small, { textAlign: 'center' }]}>
          {repeated ? 'Já estava na estante. O link do Reel foi guardado.' : `${single ? 'Adicionado' : 'Adicionados'} ${place}.`}
        </Text>
      </Animated.View>
      <View style={{ alignSelf: 'stretch', gap: 10, maxWidth: 420, width: '100%', marginHorizontal: 'auto' }}>
        <Button label="Pronto" onPress={close} />
        {single && (
          <Button
            label="Ver detalhes"
            kind="quiet"
            onPress={() => {
              close();
              router.push(`/title/${first.key}`);
            }}
          />
        )}
        <Button label={single ? 'Não é este' : 'Corrigir'} kind="quiet" onPress={() => onReject(single ? first : null)} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  problem: { color: color.accent, paddingHorizontal: GUTTER },
  done: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingHorizontal: GUTTER },
  posters: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
});
