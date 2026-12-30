import type { Store } from '../db/store';
import { isDownloaded, ReelError, type ReelPage, type ReelReader } from '../share/reel-page';
import { isInstagram } from '../share/parse-share';
import { TmdbError } from '../tmdb/client';
import type { LinkMethod, LinkPhase, SharedLink, SharedMedia, Title, TitleKey } from '../types';
import type { PopularTitle, Source } from './clues';
import { identify, type Catalog, type Identification } from './identify';
import { ALGORITHM, explainDecision, recorded, traced, type Trace, type TracedQuery } from './trace';

/** Leitura local de imagem e som. null = o aparelho não tem o recurso, ou o modelo não foi baixado. */
export interface MediaReader {
  ocr(media: SharedMedia): Promise<string | null>;
  speech(media: SharedMedia): Promise<string | null>;
  discard(media: SharedMedia): Promise<void>;
  /** false = falta baixar o modelo de voz. */
  speechReady?(): boolean;
  prepareSpeech?(): Promise<void>;
}

export interface QueueResult {
  link: SharedLink;
  outcome: 'added' | 'exists' | 'review' | 'unknown' | 'failed';
  titles: { key: TitleKey; title: string }[];
}

export interface QueueDeps {
  store: Store;
  catalog: Catalog & { details(mediaType: Title['mediaType'], id: number): Promise<Title> };
  media: MediaReader;
  /** Abre Reels públicos a partir do link. */
  reel?: ReelReader;
  popular(): Promise<PopularTitle[]>;
  /** Grava na biblioteca da partilha, seguindo as regras do app. */
  save(keys: TitleKey[], link: SharedLink): Promise<'added' | 'exists'>;
  onChange(): Promise<void> | void;
  onResult(result: QueueResult): void;
  /** Chamado quando a fila começa e termina, para pedir tempo extra ao sistema. */
  onBusy?(busy: boolean): void;
  now?(): number;
  /** Ver IdentifyOptions. */
  bySound?: boolean;
}

/** Vídeos longos não são recomendações rápidas; só a legenda é usada. */
const MAX_VIDEO_SECONDS = 600;
export const MAX_ATTEMPTS = 4;
const BACKOFF = [15_000, 60_000, 300_000];
const NEVER = Number.MAX_SAFE_INTEGER;

/** Processa uma partilha por vez. O estado vive no SQLite, então sobrevive ao fechamento do app. */
export class IdentificationQueue {
  private running: Promise<void> | null = null;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly d: QueueDeps) {}

  private now = () => this.d.now?.() ?? Date.now();

  recover(): Promise<void> {
    return this.d.store.recoverLinks(MAX_ATTEMPTS);
  }

  /** Inicia a fila, ou garante mais uma volta se ela já estiver rodando. */
  run(): Promise<void> {
    this.again = true;
    this.running ??= this.loop().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  stop(): void {
    clearTimeout(this.timer);
  }

  private async loop(): Promise<void> {
    clearTimeout(this.timer);
    this.d.onBusy?.(true);
    try {
      while (this.again) {
        this.again = false;
        for (let link = await this.d.store.claimLink(this.now()); link; link = await this.d.store.claimLink(this.now())) {
          await this.d.onChange();
          await this.process(link);
          await this.d.onChange();
        }
      }
    } finally {
      this.d.onBusy?.(false);
    }
    const next = await this.d.store.nextTryAt();
    if (next !== null && next !== NEVER) {
      this.timer = setTimeout(() => void this.run().catch(() => undefined), Math.max(1000, Math.min(next - this.now(), 3_600_000)));
    }
  }

  private async process(link: SharedLink): Promise<void> {
    const methods = new Set<LinkMethod>();
    const step = async (phase: LinkPhase) => {
      await this.d.store.updateLink(link.id, { phase, methods: [...methods] });
      await this.d.onChange();
    };
    try {
      const known = link.url ? await this.d.store.titlesForUrl(link.url) : [];
      const kept: TitleKey[] = [];
      for (const key of known) if ((await this.d.store.librariesWith(key)).length) kept.push(key);
      if (kept.length) {
        methods.add('link');
        return await this.finish(link, kept, methods);
      }

      const sources: Source[] = [];
      const trace: Trace = { algorithm: ALGORITHM, stages: [] };
      let result: Identification = { kind: 'none', complete: false, matches: [], suggestedQuery: '' };
      const analyse = async () => {
        await step('tmdb');
        const [popular, corrections] = await Promise.all([this.d.popular(), this.d.store.corrections()]);
        const queries: TracedQuery[] = [];
        const start = this.now();
        result = await identify(sources, recorded(this.d.catalog, queries), { popular, corrections, bySound: this.d.bySound ?? true });
        trace.stages.push({
          sources: sources.map((s) => s.kind),
          kind: result.kind,
          complete: result.complete,
          why: explainDecision(result),
          candidates: result.matches.map(traced),
          queries,
          ms: this.now() - start,
        });
      };

      let page: ReelPage | null = null;
      let closed = false;
      if (this.d.reel && isInstagram(link.url) && !link.media && link.speech === null) {
        await step('reel');
        page = await this.d.reel.open(link.url!);
        closed = page === null;
        trace.profile = page?.author ?? null;
        if (page?.caption) {
          methods.add('caption');
          // Guardada com a partilha: aparece no histórico e serve às correções.
          if (!link.text.includes(page.caption)) link.text = [link.text, page.caption].filter(Boolean).join('\n');
          await this.d.store.updateLink(link.id, { text: link.text });
        }
      }

      if (link.text) {
        if (!page?.caption) methods.add('text');
        sources.push({ kind: 'text', text: link.text });
      }
      // A extensão do iPhone pode ter lido a imagem antes de abrir o app.
      if (link.ocr) {
        methods.add('ocr');
        sources.push({ kind: 'ocr', text: link.ocr });
      }
      const heard = link.speech;
      if (heard !== null) {
        methods.add('speech');
        if (heard) sources.push({ kind: 'speech', text: heard });
      }
      if (sources.length) await analyse();

      const undecided = () => !result.complete;
      if (undecided() && page && (page.videoUrl || page.imageUrl)) {
        await step('video');
        const long = (page.seconds ?? 0) > MAX_VIDEO_SECONDS;
        link.media = await this.d.reel!.download(long ? { ...page, videoUrl: null } : page);
        await this.d.store.updateLink(link.id, { media: link.media });
      }
      // Imagem e som só são lidos se o texto não bastou: custam bateria.
      if (undecided() && link.media && link.ocr === null) {
        await step('ocr');
        const ocr = await this.read(() => this.d.media.ocr(link.media!));
        if (ocr !== null) {
          methods.add('ocr');
          await this.d.store.updateLink(link.id, { ocr });
          if (ocr) {
            sources.push({ kind: 'ocr', text: ocr });
            await analyse();
          }
        }
      }
      // Um nome na tela pode ser de outro filme, citado antes da recomendação: com vídeo, o áudio sempre confere.
      const onlyScreen = () => result.kind === 'auto' && methods.has('ocr');
      if ((undecided() || onlyScreen()) && link.media?.kind === 'video' && heard === null) {
        if (this.d.media.speechReady?.() === false && this.d.media.prepareSpeech) {
          await step('model');
          try {
            await this.d.media.prepareSpeech();
          } catch (error) {
            // Sem o modelo não há áudio: tenta mais tarde. Na última vez, segue com o que já leu.
            if (undecided() && link.attempts < MAX_ATTEMPTS) throw error;
          }
        }
        await step('speech');
        const speech = await this.read(() => this.d.media.speech(link.media!));
        if (speech !== null) {
          methods.add('speech');
          await this.d.store.updateLink(link.id, { speech });
        }
        if (speech) {
          sources.push({ kind: 'speech', text: speech });
          await analyse();
        }
      }

      const reason = closed
        ? 'O Instagram não mostra este Reel sem login. Ele pode ser privado ou ter sido apagado.'
        : page?.isVideo && !page.videoUrl
          ? 'O Instagram só libera o vídeo deste Reel dentro do app dele. A legenda e a capa não trazem o título.'
          : null;

      // O vídeo baixado pelo app só serve à análise; o que a pessoa anexou continua guardado.
      if (link.media && isDownloaded(link.media)) {
        await this.d.media.discard(link.media).catch(() => undefined);
        link.media = null;
        await this.d.store.updateLink(link.id, { media: null });
      }

      // A pessoa pode ter resolvido ou ignorado enquanto a análise rodava.
      const current = await this.d.store.link(link.id);
      if (!current || current.status !== 'pending') return;

      await this.d.store.saveTrace(link.id, trace);
      const main = result.matches.filter((m) => !m.incidental);
      if (main.some((m) => m.via === 'context')) methods.add('context');
      if (result.matches.some((m) => m.reasons.some((r) => r.startsWith('Você')))) methods.add('learned');
      await this.d.store.updateLink(link.id, {
        isList: result.kind === 'list',
        error: result.kind === 'none' ? reason : null,
        suggestions: result.matches.map(({ title, level, incidental, reasons }) => ({ title, level, incidental, reasons })),
      });
      if (result.kind === 'auto') return await this.finish(link, [main[0]!.title.key], methods);

      const found = result.kind !== 'none';
      await this.d.store.updateLink(link.id, { phase: found ? 'review' : 'unknown', methods: [...methods] });
      this.d.onResult({
        link: (await this.d.store.link(link.id))!,
        outcome: found ? 'review' : 'unknown',
        titles: main.map((m) => ({ key: m.title.key, title: m.title.title })),
      });
    } catch (error) {
      await this.fail(link, error, methods);
    }
  }

  /** Um arquivo ilegível não impede as outras etapas. */
  private async read(action: () => Promise<string | null>): Promise<string | null> {
    try {
      return await action();
    } catch (error) {
      console.warn('[identificação] mídia ilegível:', error instanceof Error ? error.message : error);
      return null;
    }
  }

  private async finish(link: SharedLink, keys: TitleKey[], methods: Set<LinkMethod>): Promise<void> {
    const outcome = await this.d.save(keys, link);
    // Só depois de gravar os títulos: se o app fechar antes, a repetição não duplica nada.
    await this.d.store.resolveLink(link.id, 'linked', keys);
    await this.d.store.updateLink(link.id, { methods: [...methods], media: null });
    if (link.media) await this.d.media.discard(link.media).catch(() => undefined);
    const titles = await Promise.all(keys.map(async (key) => ({ key, title: (await this.d.store.getTitle(key))?.title ?? '' })));
    this.d.onResult({ link: (await this.d.store.link(link.id))!, outcome, titles });
  }

  private async fail(link: SharedLink, error: unknown, methods: Set<LinkMethod>): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    const kind = error instanceof TmdbError || error instanceof ReelError ? error.kind : 'other';
    // Sem chave ou sem internet a culpa não é da partilha: não gasta tentativa.
    const waits = kind === 'no-key' || kind === 'bad-key' ? NEVER : kind === 'offline' ? this.now() + 60_000 : null;
    const patch = { error: message, methods: [...methods] };
    if (waits !== null) {
      return this.d.store.updateLink(link.id, { ...patch, phase: 'queued', nextTryAt: waits, attempts: link.attempts - 1 });
    }
    if (link.attempts < MAX_ATTEMPTS) {
      return this.d.store.updateLink(link.id, { ...patch, phase: 'queued', nextTryAt: this.now() + (BACKOFF[link.attempts - 1] ?? 300_000) });
    }
    await this.d.store.updateLink(link.id, { ...patch, phase: 'failed' });
    this.d.onResult({ link: (await this.d.store.link(link.id))!, outcome: 'failed', titles: [] });
  }
}
