import { useSyncExternalStore } from 'react';
import type { ShelfItem, TitleKey } from '@/core/types';
import { app, type Snapshot } from './app';

export function useApp(): Snapshot {
  return useSyncExternalStore(app.subscribe, app.getSnapshot, app.getSnapshot);
}

export function useShelfItem(key: TitleKey): ShelfItem | undefined {
  return useApp().items.find((i) => i.title.key === key);
}
