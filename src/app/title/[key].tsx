import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useScrollOffset } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lengthLabel } from '@/core/library-view';
import { isInstagram } from '@/core/share/parse-share';
import { imageUrl } from '@/core/tmdb/client';
import { EMPTY_STATE, type PersonalState, type Provider, type SharedLink, type Title, type TitleKey } from '@/core/types';
import { app } from '@/state/app';
import { useApp, useShelfItem } from '@/state/hooks';
import { toast, toastError } from '@/state/toast';
import { Button, Chip, Empty, IconButton } from '@/ui/controls';
import { success } from '@/ui/haptics';
import { Poster } from '@/ui/poster';
import { useClose } from '@/ui/screen';
import { Stars } from '@/ui/stars';
import { color, GUTTER, space, type } from '@/ui/theme';

const openUrl = (url: string) => void Linking.openURL(url).catch(toastError);

export default function TitleScreen() {
  const { key } = useLocalSearchParams<{ key: TitleKey }>();
  const close = useClose();
  const item = useShelfItem(key);
  const { items, libraries, libraryId } = useApp();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [loaded, setLoaded] = useState<Title | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<SharedLink[]>([]);
  const [state, setState] = useState<PersonalState>(EMPTY_STATE);
  const [inLibraries, setInLibraries] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    app.loadTitle(key).then(setLoaded, (e: Error) => setError(e.message));
  }, [key]);

  useEffect(() => {
    void app.store.linksFor(key).then(setLinks);
    void app.store.state(key).then(setState);
    void app.store.librariesWith(key).then(setInLibraries);
  }, [key, items]);

  const scroll = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scroll);
  const heroHeight = Math.min(height * 0.5, width > 700 ? 440 : 420);
  const heroStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(offset.get(), [-heroHeight, 0, heroHeight], [-heroHeight / 2, 0, heroHeight * 0.4], Extrapolation.CLAMP) },
      { scale: interpolate(offset.get(), [-heroHeight, 0], [2, 1], Extrapolation.CLAMP) },
    ],
  }));

  const t = loaded ?? item?.title;
  if (!t) {
    return (
      <View style={[styles.root, { justifyContent: 'center' }]}>
        {error ? (
          <Empty title="Não deu para abrir" text={error}>
            <Button label="Voltar" kind="quiet" onPress={close} />
          </Empty>
        ) : (
          <ActivityIndicator color={color.light} />
        )}
      </View>
    );
  }

  const owned = inLibraries.length > 0;
  const update = (patch: Partial<PersonalState>) => void app.setState(key, patch).then(setState, toastError);
  const reel = item?.reelUrl ?? links[0]?.url ?? null;
  const reels = [...new Set([reel, ...links.map((l) => l.url)].filter((u): u is string => !!u))];

  const add = async (target: string) => {
    setBusy(true);
    try {
      await app.addTitle(key, { libraryId: target });
      success();
      toast(`${t.title} está na estante`);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (target: string) => {
    try {
      const { reelUrl } = (await app.store.items(target)).find((i) => i.title.key === key) ?? { reelUrl: null };
      await app.removeTitle(key, target);
      toast(`${t.title} saiu da estante`, {
        label: 'Desfazer',
        run: () =>
          void app.store
            .addItem(target, t, { reelUrl, addedByName: app.snapshot.account?.name })
            .then(() => app.refresh())
            .then(() => app.syncSoon())
            .catch(toastError),
      });
    } catch (e) {
      toastError(e);
    }
  };
  const writable = libraries.filter((l) => l.role !== 'viewer');

  return (
    <View style={styles.root}>
      <Animated.ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + space.xl }}>
        <Animated.View style={[{ height: heroHeight }, heroStyle]}>
          <Image source={imageUrl(t.backdrop ?? t.poster, 'w1280')} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
          <LinearGradient
            colors={['rgba(11,11,13,0.5)', 'transparent', 'rgba(11,11,13,0.6)', color.bg]}
            locations={[0, 0.3, 0.72, 0.97]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <View style={styles.body}>
          <View style={styles.head}>
            <Poster title={t.title} path={t.poster} width={112} />
            <View style={{ flex: 1, gap: 6, justifyContent: 'flex-end' }}>
              <Text style={type.h1} accessibilityRole="header">
                {t.title}
              </Text>
              {t.originalTitle !== t.title && (
                <Text style={type.small} numberOfLines={1}>
                  {t.originalTitle}
                </Text>
              )}
            </View>
          </View>

          <Text style={type.small}>
            {[t.mediaType === 'tv' ? 'Série' : 'Filme', t.year, lengthLabel(t)].filter(Boolean).join('  ·  ')}
            {t.voteCount > 0 && (
              <Text style={{ color: color.light }}>{`  ·  ${t.voteAverage.toFixed(1).replace('.', ',')} no TMDB`}</Text>
            )}
          </Text>
          {t.genres.length > 0 && <Text style={type.small}>{t.genres.map((g) => g.name).join(', ')}</Text>}

          {owned ? (
            <>
              <View style={styles.actions}>
                <Button
                  label={state.watched ? 'Assistido' : 'Marcar assistido'}
                  icon={state.watched ? 'checkmark-circle' : 'checkmark-circle-outline'}
                  kind={state.watched ? 'primary' : 'quiet'}
                  onPress={() => update({ watched: !state.watched })}
                  style={{ flexGrow: 1 }}
                />
                <IconButton
                  icon={state.favorite ? 'heart' : 'heart-outline'}
                  tint={state.favorite ? color.accent : color.light}
                  label={state.favorite ? 'Remover dos favoritos' : 'Favoritar'}
                  onPress={() => update({ favorite: !state.favorite })}
                  style={styles.heart}
                />
              </View>
              {reels.map((url, i) => (
                <Button
                  key={url}
                  kind="quiet"
                  icon={isInstagram(url) ? 'logo-instagram' : 'link'}
                  label={reels.length > 1 ? `Ver Reel ${i + 1}` : 'Ver o Reel original'}
                  onPress={() => openUrl(url)}
                />
              ))}
              <View style={{ gap: 2 }}>
                <Text style={type.h2}>Minha nota</Text>
                <View style={{ marginLeft: -7 }}>
                  <Stars value={state.rating} onChange={(rating) => update({ rating })} />
                </View>
              </View>
            </>
          ) : (
            <Button label="Adicionar à estante" icon="add" busy={busy} onPress={() => void add(libraryId)} />
          )}

          <Where title={t} />

          <View style={{ gap: 8 }}>
            <Text style={type.h2}>Sinopse</Text>
            <Text style={[type.body, { color: '#D8D2C6' }]}>{t.overview || 'O TMDB ainda não tem sinopse em português para este título.'}</Text>
          </View>

          {t.directors.length > 0 && (
            <View style={{ gap: 4 }}>
              <Text style={type.h2}>{t.mediaType === 'tv' ? 'Criação' : 'Direção'}</Text>
              <Text style={[type.body, { color: '#D8D2C6' }]}>{t.directors.map((d) => d.name).join(', ')}</Text>
            </View>
          )}

          {t.cast.length > 0 && (
            <View style={{ gap: 12 }}>
              <Text style={type.h2}>Elenco</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -GUTTER }}
                contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 14 }}
              >
                {t.cast.map((p) => (
                  <View key={p.id} style={{ width: 82, gap: 6 }}>
                    <View style={styles.face}>
                      <Text style={type.h2}>{p.name[0]}</Text>
                      {p.photo && <Image source={imageUrl(p.photo, 'w185')} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />}
                    </View>
                    <Text style={[type.tiny, { color: color.light }]} numberOfLines={2}>
                      {p.name}
                    </Text>
                    <Text style={type.tiny} numberOfLines={2}>
                      {p.character}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {owned && writable.length > 1 && (
            <View style={{ gap: 10 }}>
              <Text style={type.h2}>Está em</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {writable.map((l) => {
                  const on = inLibraries.includes(l.id);
                  return (
                    <Chip
                      key={l.id}
                      label={l.name}
                      icon={on ? 'checkmark' : 'add'}
                      selected={on}
                      onPress={() => void (on ? remove(l.id) : add(l.id))}
                    />
                  );
                })}
              </View>
            </View>
          )}

          {item && (
            <Text style={type.tiny}>
              Adicionado em {new Date(item.addedAt).toLocaleDateString('pt-BR')}
              {item.addedByName ? ` por ${item.addedByName}` : ''}
            </Text>
          )}
          {item && writable.some((l) => l.id === libraryId) && (
            <Button label="Remover da estante" icon="trash-outline" kind="danger" onPress={() => void remove(libraryId)} />
          )}
        </View>
      </Animated.ScrollView>
      <IconButton icon="chevron-back" label="Voltar" onPress={close} style={{ position: 'absolute', top: top + 8, left: GUTTER }} />
    </View>
  );
}

const KIND: Record<Provider['kind'], string> = {
  flatrate: 'Assinatura',
  free: 'Grátis',
  ads: 'Grátis com anúncios',
  rent: 'Aluguel',
  buy: 'Compra',
};

function Where({ title }: { title: Title }) {
  const { providers } = title;
  return (
    <View style={{ gap: 12 }}>
      <Text style={type.h2}>Onde assistir</Text>
      {providers?.list.length ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            {providers.list.slice(0, 8).map((p) => (
              <View key={p.id} style={styles.provider}>
                {p.logo && <Image source={imageUrl(p.logo, 'w92')} style={styles.logo} />}
                <View style={{ flexShrink: 1 }}>
                  <Text style={type.label} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={type.tiny}>{KIND[p.kind]}</Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={type.tiny}>
            Dados do JustWatch para o Brasil{title.refreshedAt ? `, consultados em ${new Date(title.refreshedAt).toLocaleDateString('pt-BR')}` : ''}.
          </Text>
          {providers.link && (
            <Text style={[type.small, { color: color.light, textDecorationLine: 'underline' }]} accessibilityRole="link" onPress={() => openUrl(providers.link!)}>
              Ver opções no TMDB
            </Text>
          )}
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name="tv-outline" size={18} color={color.faint} />
          <Text style={[type.small, { flex: 1 }]}>
            {providers ? 'Nenhuma plataforma informada no Brasil no momento.' : 'Disponibilidade ainda não consultada.'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  body: { paddingHorizontal: GUTTER, gap: space.md, marginTop: -110, width: '100%', maxWidth: 760, alignSelf: 'center' },
  head: { flexDirection: 'row', gap: 16 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  heart: { width: 50, height: 50, borderRadius: 25 },
  provider: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 158 },
  logo: { width: 42, height: 42, borderRadius: 10, backgroundColor: color.raised },
  face: {
    width: 82,
    height: 82,
    borderRadius: 41,
    overflow: 'hidden',
    backgroundColor: color.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
