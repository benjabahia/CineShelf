import { ScrollView } from 'react-native';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { Chip } from './controls';
import { GUTTER } from './theme';

/** Troca entre a estante pessoal e as compartilhadas. Some quando só existe uma. */
export function LibrarySwitch({ inset = GUTTER }: { inset?: number }) {
  const { libraries, libraryId } = useApp();
  if (libraries.length < 2) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: inset }}
    >
      {libraries.map((l) => (
        <Chip
          key={l.id}
          label={l.name}
          icon={l.shared ? 'people' : 'person'}
          selected={l.id === libraryId}
          onPress={() => void app.selectLibrary(l.id)}
        />
      ))}
    </ScrollView>
  );
}
