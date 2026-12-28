import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Suggestion, TitleKey, TitleSummary } from '@/core/types';
import { useApp } from '@/state/hooks';
import { Button } from './controls';
import { Poster } from './poster';
import { Press } from './press';
import { color, GUTTER, space, type } from './theme';

const CHANCE = { high: 'Muito provável', medium: 'Provável', low: 'Possível' } as const;

interface Props {
  suggestions: Suggestion[];
  /** Lista: marca vários e confirma no fim. Dúvida: um toque já resolve. */
  multiple: boolean;
  busy: boolean;
  onConfirm: (titles: TitleSummary[]) => void;
  header: ReactNode;
  footer: ReactNode;
}

export function SuggestionList({ suggestions, multiple, busy, onConfirm, header, footer }: Props) {
  const { bottom } = useSafeAreaInsets();
  const { items } = useApp();
  const owned = new Set(items.map((i) => i.title.key));
  const [picked, setPicked] = useState<Set<TitleKey>>(
    () => new Set(multiple ? suggestions.filter((s) => s.level === 'high' && !s.incidental).map((s) => s.title.key) : []),
  );
  const [tapped, setTapped] = useState<TitleKey | null>(null);

  const press = (t: TitleSummary) => {
    if (!multiple) {
      setTapped(t.key);
      return onConfirm([t]);
    }
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(t.key)) next.add(t.key);
      return next;
    });
  };
  const main = suggestions.filter((s) => !s.incidental);
  const all = main.length > 0 && main.every((s) => picked.has(s.title.key));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: multiple ? space.md : bottom + space.xl }]}>
        {header}
        {multiple && main.length > 1 && (
          <Button
            label={all ? 'Desmarcar todos' : 'Marcar todos'}
            kind="quiet"
            style={{ alignSelf: 'flex-start' }}
            onPress={() => setPicked(new Set(all ? [] : main.map((s) => s.title.key)))}
          />
        )}
        {suggestions.map(({ title: t, level, incidental, reasons }) => {
          const on = picked.has(t.key);
          const kind = t.mediaType === 'tv' ? 'Série' : 'Filme';
          const chance = incidental ? 'Citado só como comparação' : CHANCE[level];
          return (
            <Press
              key={t.key}
              to={0.98}
              disabled={busy}
              onPress={() => press(t)}
              accessibilityRole={multiple ? 'checkbox' : 'button'}
              accessibilityState={multiple ? { checked: on } : undefined}
              accessibilityLabel={[t.title, kind, t.year, chance].filter(Boolean).join(', ')}
              style={[styles.row, on && { backgroundColor: color.raised }]}
            >
              <Poster title={t.title} path={t.poster} width={68} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={type.label} numberOfLines={2}>
                  {t.title}
                </Text>
                <Text style={type.small}>{[kind, t.year].filter(Boolean).join(' · ')}</Text>
                <Text style={[type.small, { color: color.light }]}>{chance}</Text>
                {!incidental && reasons.length > 0 && (
                  <Text style={type.tiny} numberOfLines={2}>
                    {reasons.join(' · ')}
                  </Text>
                )}
                {owned.has(t.key) && <Text style={[type.tiny, { color: color.accent }]}>Já está na estante</Text>}
              </View>
              {multiple ? (
                <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? color.light : color.faint} />
              ) : (
                busy && tapped === t.key && <ActivityIndicator color={color.light} />
              )}
            </Press>
          );
        })}
        {footer}
      </ScrollView>
      {multiple && (
        <View style={[styles.bar, { paddingBottom: bottom + space.sm }]}>
          <Button
            label={picked.size === 0 ? 'Escolha os títulos' : picked.size === 1 ? 'Adicionar 1 título' : `Adicionar ${picked.size} títulos`}
            disabled={picked.size === 0}
            busy={busy}
            onPress={() => onConfirm(suggestions.filter((s) => picked.has(s.title.key)).map((s) => s.title))}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER, gap: space.sm, width: '100%', maxWidth: 680, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 8, marginHorizontal: -8, borderRadius: 14 },
  bar: {
    paddingHorizontal: GUTTER,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.line,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
});
