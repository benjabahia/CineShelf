import { LinearGradient } from 'expo-linear-gradient';
import type { ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Press } from './press';
import { color, GUTTER, POSTER_RATIO, type } from './theme';

interface Props<T> {
  title: string;
  data: T[];
  width: number;
  keyOf: (item: T) => string;
  render: (item: T) => ReactElement;
  onMore?: () => void;
}

/** Fileira de pôsteres apoiada em uma prateleira iluminada: a assinatura visual do app. */
export function Shelf<T>({ title, data, width, keyOf, render, onMore }: Props<T>) {
  if (!data.length) return null;
  const gap = 12;
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={[type.h2, { flexShrink: 1 }]} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {onMore && (
          <Press onPress={onMore} hitSlop={12} accessibilityLabel={`Ver tudo: ${title}`}>
            <Text style={type.small}>Ver tudo</Text>
          </Press>
        )}
      </View>
      <FlatList
        horizontal
        data={data}
        keyExtractor={keyOf}
        renderItem={({ item }) => render(item)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap }}
        snapToInterval={width + gap}
        decelerationRate="fast"
        initialNumToRender={5}
        style={{ height: width * POSTER_RATIO, flexGrow: 0 }}
      />
      <LinearGradient
        colors={['transparent', 'rgba(246,240,228,0.5)', 'rgba(246,240,228,0.5)', 'transparent']}
        locations={[0, 0.18, 0.62, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.edge}
      />
      <LinearGradient colors={['rgba(246,240,228,0.07)', 'transparent']} style={styles.glow} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 18 },
  head: {
    paddingHorizontal: GUTTER,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  edge: { height: 2, backgroundColor: color.bg },
  glow: { height: 20 },
});
