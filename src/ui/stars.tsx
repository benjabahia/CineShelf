import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { Press } from './press';
import { color } from './theme';

/** Tocar de novo na nota atual a remove. */
export function Stars({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = value !== null && n <= value;
        return (
          <Press
            key={n}
            to={0.8}
            onPress={() => onChange(value === n ? null : n)}
            accessibilityLabel={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
            accessibilityState={{ selected: value === n }}
            style={{ padding: 7 }}
          >
            <Ionicons name={filled ? 'star' : 'star-outline'} size={30} color={filled ? color.accent : color.faint} />
          </Press>
        );
      })}
    </View>
  );
}
