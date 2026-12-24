import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TitleKey, TitleSummary } from '@/core/types';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { Field } from './controls';
import { Poster } from './poster';
import { Press } from './press';
import { color, GUTTER, space, type } from './theme';

interface Props {
  initialQuery?: string;
  autoFocus?: boolean;
  /** Mostrados enquanto a pessoa não digita nada. */
  suggestions?: TitleSummary[];
  busyKey?: TitleKey | null;
  onPick: (title: TitleSummary) => void;
  header?: ReactNode;
}

/** Busca no TMDB enquanto a pessoa digita; um toque no resultado já adiciona. */
export function TitleSearch({ initialQuery = '', autoFocus, suggestions = [], busyKey, onPick, header }: Props) {
  const { bottom } = useSafeAreaInsets();
  const { items } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<TitleSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const run = useRef(0);
  const owned = new Set(items.map((i) => i.title.key));

  useEffect(() => {
    const id = ++run.current;
    if (query.trim().length < 2) {
      setResults(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      app.tmdb
        .search(query)
        .then((r) => {
          if (run.current !== id) return;
          setResults(r);
          setError(null);
        })
        .catch((e: Error) => run.current === id && setError(e.message))
        .finally(() => run.current === id && setLoading(false));
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  const data = results ?? suggestions;
  return (
    <FlatList
      data={data}
      keyExtractor={(t) => t.key}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={[styles.content, { paddingBottom: bottom + space.xl }]}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: 6 }}>
          {header}
          <Field
            icon="search"
            placeholder="Nome do filme ou da série"
            value={query}
            onChangeText={setQuery}
            autoFocus={autoFocus}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            right={loading ? <ActivityIndicator size="small" color={color.dim} /> : null}
          />
          {error && <Text style={[type.small, { color: color.accent }]}>{error}</Text>}
          {!results && suggestions.length > 0 && <Text style={type.h2}>É algum destes?</Text>}
        </View>
      }
      ListEmptyComponent={
        results && !loading && !error ? (
          <Text style={[type.small, { paddingVertical: space.lg }]}>
            Nada encontrado para “{query.trim()}”. Tente o título original.
          </Text>
        ) : undefined
      }
      renderItem={({ item }) => (
        <Press
          to={0.98}
          disabled={!!busyKey}
          onPress={() => onPick(item)}
          accessibilityLabel={`${item.title}, ${item.mediaType === 'tv' ? 'série' : 'filme'}${item.year ? `, ${item.year}` : ''}`}
          style={styles.row}
        >
          <Poster title={item.title} path={item.poster} width={58} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.label} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={type.small}>
              {[item.mediaType === 'tv' ? 'Série' : 'Filme', item.year].filter(Boolean).join(' · ')}
            </Text>
            {owned.has(item.key) && <Text style={[type.tiny, { color: color.accent }]}>Já está na estante</Text>}
          </View>
          {busyKey === item.key && <ActivityIndicator color={color.light} />}
        </Press>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, gap: 6, width: '100%', maxWidth: 680, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
});
