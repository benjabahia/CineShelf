import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { imageUrl, type ImageSize } from '@/core/tmdb/client';
import { Press } from './press';
import { color, POSTER_RATIO, type } from './theme';

interface Props {
  title: string;
  path: string | null;
  width: number;
  onPress?: () => void;
  watched?: boolean;
  favorite?: boolean;
  /** Linha sob o pôster; usada em recomendações. */
  caption?: string;
}

const sizeFor = (width: number): ImageSize => (width <= 100 ? 'w342' : width <= 190 ? 'w500' : 'w780');

export const Poster = memo(function Poster({ title, path, width, onPress, watched, favorite, caption }: Props) {
  const uri = imageUrl(path, sizeFor(width));
  const status = [watched && 'assistido', favorite && 'favorito'].filter(Boolean).join(', ');
  const art = (
    <View style={[styles.frame, { width, height: width * POSTER_RATIO }]}>
      {/* O título fica por baixo: aparece enquanto a imagem carrega ou se ela não existir. */}
      <Text style={styles.fallback} numberOfLines={4}>
        {title}
      </Text>
      {uri && <Image source={uri} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} recyclingKey={uri} />}
      {(watched || favorite) && (
        <View style={styles.badges}>
          {favorite && (
            <View style={styles.badge}>
              <Ionicons name="heart" size={12} color={color.accent} />
            </View>
          )}
          {watched && (
            <View style={styles.badge}>
              <Ionicons name="checkmark" size={13} color={color.light} />
            </View>
          )}
        </View>
      )}
    </View>
  );
  if (!onPress) return art;
  return (
    <Press onPress={onPress} accessibilityLabel={status ? `${title}, ${status}` : title} style={{ width, gap: 8 }}>
      {art}
      {caption && (
        <Text style={type.tiny} numberOfLines={2}>
          {caption}
        </Text>
      )}
    </Press>
  );
});

const styles = StyleSheet.create({
  frame: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: color.raised,
    justifyContent: 'flex-end',
  },
  fallback: { color: color.dim, fontSize: 13, fontWeight: '600', padding: 10 },
  badges: { position: 'absolute', right: 6, bottom: 6, flexDirection: 'row', gap: 4 },
  badge: {
    width: 23,
    height: 23,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,11,13,0.82)',
  },
});
