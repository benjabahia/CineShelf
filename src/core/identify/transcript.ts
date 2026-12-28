/** Mesmas opções no app (whisper.rn) e no teste com áudio real (whisper.node). */
export const SPEECH_OPTIONS = { language: 'auto', temperature: 0, maxThreads: 4 } as const;

/** Frases que o Whisper inventa quando só há música ou silêncio. */
const INVENTED =
  /^(?:legendas? (?:pela|por|da) comunidade.*|(?:legendas?|tradu[cç][aã]o|transcri[cç][aã]o) (?:e |por |de ).*|obrigad[oa](?: por assistir)?|thanks? (?:you )?for watching|thank you|you|tchau|e a[ií]|inscreva-se.*|amara\.org.*|.*amara\.org.*)$/iu;

/** Tira marcações de som e frases inventadas. Devolve "" quando não houve fala. */
export function cleanTranscript(raw: string): string {
  const text = raw
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|[♪♫]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => !INVENTED.test(s.replace(/[.!?\s]+$/, '')) && /\p{L}{2}/u.test(s));
  // Repetição em laço também é sinal de áudio sem fala.
  const unique = sentences.filter((s, i) => s !== sentences[i - 1]);
  return unique.join(' ');
}
