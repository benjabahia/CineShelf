import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { AiStatus } from '@/core/identify/ai';
import { labLinks, scoreLab, type LabReport, type LabScore } from '@/core/identify/lab';
import { AI_STATUS, phoneAi, shareLab } from '@/services/lab';
import { app } from '@/state/app';
import { useApp } from '@/state/hooks';
import { toastError } from '@/state/toast';
import { Button } from '@/ui/controls';
import { FormScreen } from '@/ui/screen';
import { color, space, type } from '@/ui/theme';

/** Teste voluntário: compara as regras do app com a IA e a transcrição do iPhone. A estante não muda. */
export default function Lab() {
  const { links, hasTmdbKey } = useApp();
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [report, setReport] = useState<LabReport | null>(null);
  const stop = useRef(false);
  const chosen = labLinks(links);

  useEffect(() => {
    void phoneAi.status().then(setStatus, () => setStatus('unavailable'));
    return () => {
      stop.current = true;
    };
  }, []);

  const run = async (hear: boolean) => {
    stop.current = false;
    setReport(null);
    setProgress({ done: 0, total: chosen.length });
    try {
      setReport(await app.compareWithAi(chosen, { hear, onProgress: (done, total) => setProgress({ done, total }), stopped: () => stop.current }));
    } catch (e) {
      toastError(e);
    } finally {
      setProgress(null);
    }
  };

  const ready = !progress && chosen.length > 0 && hasTmdbKey;
  return (
    <FormScreen title="Teste da IA">
      <Text style={type.small}>
        Compara o jeito atual de identificar com a IA do iPhone, usando os Reels que você já recebeu. Tudo acontece no aparelho, e sua estante não muda.
      </Text>
      {status && <Text style={[type.small, { color: color.light }]}>{AI_STATUS[status]}</Text>}
      {!hasTmdbKey && <Text style={type.small}>Antes, salve a chave do TMDB em Ajustes.</Text>}
      {!chosen.length && <Text style={type.small}>Ainda não há Reels analisados por aqui. Compartilhe alguns primeiro.</Text>}

      {status === 'available' && (
        <Button label={progress ? `Comparando ${progress.done} de ${progress.total}` : `Comparar ${chosen.length} Reels com a IA`} busy={!!progress} disabled={!ready} onPress={() => void run(false)} />
      )}
      <Button label="Comparar também a transcrição da Apple" kind="quiet" disabled={!ready} onPress={() => void run(true)} />
      {progress && <Text style={type.tiny}>{progress.done} de {progress.total}. Mantenha o app aberto.</Text>}
      {progress && <Button label="Parar" kind="quiet" onPress={() => (stop.current = true)} />}

      {report && (
        <View style={styles.card}>
          <Compare label="Com a IA" result={scoreLab(report.rows)} />
          {report.rows.some((r) => r.apple) && <Compare label="Com a transcrição da Apple" result={scoreLab(report.rows, 'withApple')} />}
          <Text style={type.tiny}>
            A conta usa como certo o título que está na estante. Confira se os Reels do teste estão corretos antes de confiar nela.
          </Text>
          <Button label="Exportar comparação" icon="share-outline" onPress={() => void shareLab(report).catch(toastError)} />
        </View>
      )}
    </FormScreen>
  );
}

const line = (s: LabScore) => `${s.first} de ${s.compared} certos em primeiro; salvaria ${s.saved}, com ${s.savedWrong} errado${s.savedWrong === 1 ? '' : 's'}`;

function Compare({ label, result }: { label: string; result: ReturnType<typeof scoreLab> }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={type.label}>Jeito atual</Text>
      <Text style={type.small}>{line(result.rules)}</Text>
      <Text style={type.label}>{label}</Text>
      <Text style={type.small}>{line(result.other)}</Text>
      {result.failed > 0 && <Text style={type.tiny}>{result.failed} sem resposta, fora da conta dos dois lados.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({ card: { backgroundColor: color.surface, borderRadius: 18, padding: space.md, gap: 14 } });
