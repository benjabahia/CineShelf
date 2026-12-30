import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { genresOf, lengthLabel, type Section } from '@/core/library-view';
import { phaseLabel } from '@/core/identify/messages';
import { imageUrl } from '@/core/tmdb/client';
import type { ShelfItem } from '@/core/types';
import { useApp } from '@/state/hooks';
import { Button, IconButton } from '@/ui/controls';
import { LibrarySwitch } from '@/ui/library-switch';
import { Poster } from '@/ui/poster';
import { Press } from '@/ui/press';
import { Shelf } from '@/ui/shelf';
import { color, GUTTER, space, TAB_BAR, type } from '@/ui/theme';

export default function Home() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { items, pending, working, hasTmdbKey } = useApp();

  const posterWidth = Math.min(150, Math.round(width * 0.33));
  const unwatched = items.filter((i) => !i.state.watched);
  const hero = unwatched.find((i) => i.title.backdrop) ?? items.find((i) => i.title.backdrop) ?? items[0];
  const shelves: { title: string; section: Section; genreId?: number; data: ShelfItem[] }[] = [
    { title: 'Chegaram há pouco', section: 'all', data: items.slice(0, 15) },
    { title: 'Para assistir', section: 'unwatched', data: [...unwatched].reverse().slice(0, 15) },
    { title: 'Favoritos', section: 'favorites', data: items.filter((i) => i.state.favorite).slice(0, 15) },
    ...genresOf(items)
      .map((g) => ({ genre: g, data: items.filter((i) => i.title.genres.some((x) => x.id === g.id)) }))
      .filter((g) => g.data.length >= 3)
      .slice(0, 5)
      .map(({ genre, data }) => ({ title: genre.name, section: 'all' as const, genreId: genre.id, data: data.slice(0, 15) })),
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottom + TAB_BAR + space.lg, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        {hero ? <Hero item={hero} height={Math.round(Math.min(560, height * 0.6))} /> : <View style={{ height: top + 76 }} />}

        {!hasTmdbKey && (
          <Notice
            icon="key-outline"
            title="Falta só a chave do TMDB"
            text="É gratuita e libera a busca de filmes e séries."
            onPress={() => router.push('/settings')}
          />
        )}
        {working.length > 0 && (
          <Notice
            icon="film-outline"
            title={working.length === 1 ? 'Identificando 1 Reel' : `Identificando ${working.length} Reels`}
            text={working[0]!.error ?? `${phaseLabel(working[0]!)}…`}
            onPress={() => router.push('/history')}
          />
        )}
        {pending.length > 0 && (
          <Notice
            icon="film-outline"
            title={pending.length === 1 ? '1 Reel esperando você' : `${pending.length} Reels esperando você`}
            text="Toque para confirmar ou buscar o título."
            onPress={() => router.push('/history')}
          />
        )}

        {items.length > 0 ? (
          <View style={{ gap: space.md, marginTop: space.md }}>
            <LibrarySwitch />
            {shelves.map((s) => (
              <Shelf
                key={s.title}
                title={s.title}
                data={s.data}
                width={posterWidth}
                keyOf={(i) => i.title.key}
                onMore={() =>
                  router.navigate({
                    pathname: '/collection',
                    params: { section: s.section, genre: s.genreId ? String(s.genreId) : '' },
                  })
                }
                render={(i) => (
                  <Poster
                    title={i.title.title}
                    path={i.title.poster}
                    width={posterWidth}
                    watched={i.state.watched}
                    favorite={i.state.favorite}
                    onPress={() => router.push(`/title/${i.title.key}`)}
                  />
                )}
              />
            ))}
          </View>
        ) : (
          <Welcome />
        )}
      </ScrollView>

      <View pointerEvents="box-none" style={[styles.bar, { top: top + 8 }]}>
        <View style={styles.brand} accessible accessibilityRole="image" accessibilityLabel="acervo">
          <Image source={require('../../../assets/images/acervo-wordmark.svg')} style={styles.wordmark} contentFit="contain" />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <IconButton icon="add" label="Adicionar título" onPress={() => router.push('/add')} />
          <IconButton icon="settings-outline" label="Ajustes" onPress={() => router.push('/settings')} />
        </View>
      </View>
    </View>
  );
}

function Hero({ item, height }: { item: ShelfItem; height: number }) {
  const router = useRouter();
  const t = item.title;
  const wide = useWindowDimensions().width > 700;
  const art = wide ? imageUrl(t.backdrop ?? t.poster, 'w1280') : imageUrl(t.art ?? t.backdrop ?? t.poster, t.art ? 'w780' : 'w1280');
  return (
    <Press to={0.99} onPress={() => router.push(`/title/${t.key}`)} accessibilityLabel={`Destaque: ${t.title}`}>
      <Animated.View entering={FadeIn.duration(500)} style={{ height, justifyContent: 'flex-end' }}>
        <Image source={art} style={[StyleSheet.absoluteFill, { bottom: 2 }]} contentFit="cover" contentPosition="top" transition={300} />
        <LinearGradient
          colors={['rgba(11,11,13,0.75)', 'transparent', 'rgba(11,11,13,0.55)', color.bg]}
          locations={[0, 0.28, 0.62, 0.97]}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ paddingHorizontal: GUTTER, gap: 6 }}>
          <Text style={[type.hero, { maxWidth: 560 }]} numberOfLines={3}>
            {t.title}
          </Text>
          <Text style={[type.small, { color: color.light }]}>
            {[t.year, lengthLabel(t), t.genres[0]?.name].filter(Boolean).join('  ·  ')}
          </Text>
        </View>
      </Animated.View>
    </Press>
  );
}

function Notice({ icon, title, text, onPress }: { icon: 'key-outline' | 'film-outline'; title: string; text: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} to={0.98} style={styles.notice}>
      <Ionicons name={icon} size={24} color={color.accent} />
      <View style={{ flex: 1 }}>
        <Text style={type.label}>{title}</Text>
        <Text style={type.small}>{text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={color.faint} />
    </Press>
  );
}

function Welcome() {
  const router = useRouter();
  return (
    <View style={styles.welcome}>
      <Text style={type.hero}>Sua estante{'\n'}começa em um Reel.</Text>
      <Text style={[type.body, { color: color.dim }]}>
        Viu um filme no Instagram? Toque em compartilhar, escolha CineShelf e pronto. Se o app não aparecer na lista,
        deslize até o fim, toque em Mais e ative o CineShelf.
      </Text>
      <LibrarySwitch inset={0} />
      <Button label="Buscar um título" icon="search" onPress={() => router.push('/add')} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: GUTTER,
    right: GUTTER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { backgroundColor: color.brand, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  wordmark: { width: 112, height: 12.8 },
  notice: {
    marginHorizontal: GUTTER,
    marginTop: space.md,
    padding: space.md,
    borderRadius: 16,
    backgroundColor: color.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  welcome: { flex: 1, justifyContent: 'center', padding: GUTTER, gap: space.md, maxWidth: 560 },
});
