import { useState } from 'react';
import { shareDiagnostic } from '@/services/diagnostic';
import { app } from '@/state/app';
import { toastError } from '@/state/toast';
import { confirm } from './confirm';
import { Button } from './controls';

export function DiagnosticButton({ linkId }: { linkId: string }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const yes = await confirm(
      'Exportar diagnóstico?',
      'O arquivo leva o link, a legenda, o texto da tela, a transcrição e como o app decidiu. Nada é enviado sozinho: você escolhe para onde vai.',
      'Exportar',
      false,
    );
    if (!yes) return;
    setBusy(true);
    await shareDiagnostic(app.store, linkId).catch(toastError);
    setBusy(false);
  };
  return <Button label="Exportar diagnóstico" icon="document-text-outline" kind="quiet" busy={busy} onPress={() => void run()} />;
}
