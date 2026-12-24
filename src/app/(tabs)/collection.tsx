import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { genresOf, SECTIONS, SORTS, viewItems, type Section, type Sort } from '@/core/library-view';
import { useApp } from '@/state/hooks';
import { Button, Chip, Empty, Field, IconButton } from '@/ui/controls';
import { LibrarySwitch } from '@/ui/library-switch';
import { Poster } from '@/ui/poster';
import { Press } from '@/ui/press';
import { color, GUTTER, space, TAB_BAR, type } from '@/ui/theme';

const GAP = 10;

export default function Collection() {
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: Section; genre?: string }>();
  const { items } = useApp();
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('added');
  const [reversed, setReversed] = useState(false);

  // Seção e gênero vivem na rota: "Ver tudo" no Início chega aqui já filtrado.
  const section = SECTIONS.some((s) => s.id === params.section) ? params.section! : 'all';
  const genreId = Number(params.genre) || null;
  const genres = genresOf(items);
  const shown = viewItems(items, { section, sort, reversed, genreId, query });

  const columns = Math.max(3, Math.floor((width - GUTTER * 2) / 150));
  // Folga de 1: telas com largura fracionária não podem quebrar a grade.
  const cell = Math.floor((width - 1 - GUTTER * 2 - GAP * (columns - 1)) / columns);
  const filtered = section !== 'all' || genreId !== null || query !== '';

  return (
    <FlatList
      key={columns}
      numColumns={columns}
      showsVerticalScrollIndicator={false}
      data={shown}
      keyExtractor={(i) => i.title.key}
      columnWrapperStyle={{ gap: GAP }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: GUTTER, paddingTop: top + 12, paddingBottom: bottom + TAB_BAR + space.lg }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      renderItem={({ item }) => (
        <Poster
          title={item.title.title}
          path={item.title.poster}
          width={cell}
          watched={item.state.watched}
          favorite={item.state.favorite}
          onPress={() => router.push(`/title/${item.title.key}`)}
        />
      )}
      ListHeaderComponent={
        <View style={{ gap: 14, marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={type.h1} accessibilityRole="header">
              Coleção
            </Text>
            <IconButton icon="add" label="Adicionar título" onPress={() => router.push('/add')} />
          </View>
          <Bleed>
            <LibrarySwitch />
          </Bleed>
          <Field
            icon="search"
            placeholder="Buscar na coleção"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          <Row>
            {SECTIONS.map((s) => (
              <Chip key={s.id} label={s.label} selected={s.id === section} onPress={() => router.setParams({ section: s.id })} />
            ))}
          </Row>
          {genres.length > 1 && (
            <Row>
              <Chip label="Todos os gêneros" selected={genreId === null} onPress={() => router.setParams({ genre: '' })} />
              {genres.map((g) => (
                <Chip
                  key={g.id}
                  label={g.name}
                  selected={g.id === genreId}
                  onPress={() => router.setParams({ genre: g.id === genreId ? '' : String(g.id) })}
                />
              ))}
            </Row>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 6 }}>
            {SORTS.map((s) => {
              const on = s.id === sort;
              return (
                <Press
                  key={s.id}
                  hitSlop={8}
                  accessibilityLabel={`Ordenar por ${s.label}${on ? ', tocar inverte a ordem' : ''}`}
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    setReversed(on ? !reversed : false);
                    setSort(s.id);
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 }}
                >
                  <Text style={[type.small, on && { color: color.light, fontWeight: '600' }]}>{s.label}</Text>
                  {on && <Ionicons name={reversed ? 'arrow-up' : 'arrow-down'} size={13} color={color.light} />}
                </Press>
              );
            })}
          </View>
        </View>
      }
      ListEmptyComponent={
        filtered && items.length > 0 ? (
          <Empty title="Nada por aqui" text="Nenhum título combina com estes filtros.">
            <Button
              label="Limpar filtros"
              kind="quiet"
              onPress={() => {
                setQuery('');
                router.setParams({ section: 'all', genre: '' });
              }}
            />
          </Empty>
        ) : (
          <Empty title="Estante vazia" text="Compartilhe um Reel com o CineShelf ou busque um título.">
            <Button label="Buscar um título" icon="search" onPress={() => router.push('/add')} />
          </Empty>
        )
      }
    />
  );
}

function Bleed({ children }: { children: React.ReactNode }) {
  return <View style={{ marginHorizontal: -GUTTER }}>{children}</View>;
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <Bleed>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: GUTTER }}>
        {children}
      </ScrollView>
    </Bleed>
  );
}
