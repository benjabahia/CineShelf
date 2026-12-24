import { useState } from 'react';
import { View } from 'react-native';
import type { TitleKey, TitleSummary } from '@/core/types';
import { app } from '@/state/app';
import { toast, toastError } from '@/state/toast';
import { success } from '@/ui/haptics';
import { LibrarySwitch } from '@/ui/library-switch';
import { SheetHeader, useClose } from '@/ui/screen';
import { color } from '@/ui/theme';
import { TitleSearch } from '@/ui/title-search';

export default function Add() {
  const close = useClose();
  const [busy, setBusy] = useState<TitleKey | null>(null);

  const pick = async (t: TitleSummary) => {
    setBusy(t.key);
    try {
      const result = await app.addTitle(t.key);
      success();
      toast(result === 'added' ? `${t.title} está na estante` : `${t.title} já estava na estante`);
      close();
    } catch (e) {
      toastError(e);
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <SheetHeader title="Adicionar" />
      <TitleSearch autoFocus busyKey={busy} onPick={(t) => void pick(t)} header={<LibrarySwitch inset={0} />} />
    </View>
  );
}
