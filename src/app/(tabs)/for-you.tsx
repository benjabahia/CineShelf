import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Recommendation } from '@/core/recommend/engine';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { Button, Empty } from '@/ui/controls';
import { LibrarySwitch } from '@/ui/library-switch';
import { Poster } from '@/ui/poster';
import { color, GUTTER, space, TAB_BAR, type } from '@/ui/theme';

const GAP = 14;

export default function ForYou() {
  const router = useRouter();
  const focused = useIsFocused();
  const { items, libraryId, hasTmdbKey } = useApp();
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [list, setList] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!focused || !items.length || !hasTmdbKey) return;
    let alive = true;
    app
      .recommendations()
      .then((r) => {
        if (!alive) return;
        setList(r);
        setError(null);
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [focused, items, libraryId, hasTmdbKey]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      setList(await app.recommendations(true));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const columns = Math.max(2, Math.floor((width - GUTTER * 2) / 190));
  // Folga de 1: telas com largura fracionária não podem quebrar a grade.
  const cell = Math.floor((width - 1 - GUTTER * 2 - GAP * (columns - 1)) / columns);

  let body;
  if (!items.length) {
    body = (
      <Empty title="Ainda não conheço seu gosto" text="Adicione alguns títulos. As sugestões vêm dos gêneros, diretores, elenco e temas deles.">
        <Button label="Buscar um título" icon="search" onPress={() => router.push('/add')} />
      </Empty>
    );
  } else if (!hasTmdbKey) {
    body = (
      <Empty title="Falta a chave do TMDB" text="As sugestões são calculadas no aparelho com dados do TMDB.">
        <Button label="Abrir Ajustes" onPress={() => router.push('/settings')} />
      </Empty>
    );
  } else if (error && !list) {
    body = (
      <Empty title="Sem sugestões agora" text={error}>
        <Button label="Tentar de novo" kind="quiet" onPress={() => void refresh()} />
      </Empty>
    );
  } else if (!list) {
    body = <ActivityIndicator color={color.light} style={{ marginTop: 80 }} />;
  } else if (!list.length) {
    body = <Empty title="Nada novo por enquanto" text="Adicione ou avalie mais títulos para abrir novos caminhos." />;
  } else {
    body = (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, rowGap: 22, paddingHorizontal: GUTTER }}>
        {list.map((r) => (
          <Poster
            key={r.title.key}
            title={r.title.title}
            path={r.title.poster}
            width={cell}
            caption={r.reason}
            onPress={() => router.push(`/title/${r.title.key}`)}
          />
        ))}
      </View>
    );
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: top + 12, paddingBottom: bottom + TAB_BAR + space.lg, gap: space.md }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={color.light} />}
    >
      <Text style={[type.h1, { paddingHorizontal: GUTTER }]} accessibilityRole="header">
        Para você
      </Text>
      <LibrarySwitch />
      {body}
    </ScrollView>
  );
}
