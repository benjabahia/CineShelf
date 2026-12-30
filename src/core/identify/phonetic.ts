import { normalize } from '../text';

/**
 * Como um nome soa para quem fala português. "no esferato" e "Nosferatu" ficam quase iguais.
 * Serve só para levantar suspeitos: soar parecido não prova que é o mesmo título.
 */
export function soundOf(text: string): string {
  return normalize(text)
    .replace(/ /g, '')
    .replace(/ph/g, 'f').replace(/th/g, 't').replace(/[sc]h/g, 'x').replace(/lh/g, 'l').replace(/nh/g, 'n').replace(/h/g, '')
    .replace(/qu(?=[ei])/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/c(?=[eiy])/g, 's').replace(/g(?=[eiy])/g, 'j')
    .replace(/ck|[cq]/g, 'k').replace(/z|ss/g, 's').replace(/y/g, 'i').replace(/w/g, 'u')
    .replace(/m(?=[^aeiou]|$)/g, 'n')
    .replace(/(.)\1+/g, '$1')
    .replace(/e$/, 'i').replace(/o$/, 'u').replace(/l(?=[^aeiou]|$)/g, 'u');
}

const row = new Uint8Array(64);
function distance(a: string, b: string, limit: number): number {
  for (let j = 0; j <= b.length; j++) row[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const letter = a.charCodeAt(i - 1);
    let corner = row[0]!;
    let least = (row[0] = i);
    for (let j = 1; j <= b.length; j++) {
      const up = row[j]!;
      let d = letter === b.charCodeAt(j - 1) ? corner : corner + 1;
      if (up + 1 < d) d = up + 1;
      if (row[j - 1]! + 1 < d) d = row[j - 1]! + 1;
      corner = up;
      row[j] = d;
      if (d < least) least = d;
    }
    if (least > limit) return limit + 1;
  }
  return row[b.length]!;
}

/** 0 a 1, a partir dos sons já calculados. */
export function soundLikeness(first: string, second: string): number {
  const a = first.slice(0, 60);
  const b = second.slice(0, 60);
  const longest = Math.max(a.length, b.length);
  if (!longest) return 0;
  return Math.max(0, 1 - distance(a, b, Math.ceil(longest * 0.4)) / longest);
}

export interface HeardName {
  /** O nome conhecido que soa parecido. */
  name: string;
  /** O que a transcrição escreveu. */
  heard: string;
  likeness: number;
}

/** Quantas vezes cada letra aparece: descarta quase tudo antes da conta cara. */
function lettersOf(sound: string): Uint8Array {
  const count = new Uint8Array(27);
  for (let i = 0; i < sound.length; i++) {
    const at = sound.charCodeAt(i) - 97;
    count[at >= 0 && at < 26 ? at : 26]!++;
  }
  return count;
}

interface Heard {
  heard: string;
  sound: string;
  size: number;
  letters: Uint8Array;
}
let last: { speech: string; parts: Heard[] } = { speech: '', parts: [] };

/** Todos os trechos de até sete palavras. A mesma fala é comparada com muitos nomes, então a última fica guardada. */
function partsOf(speech: string): Heard[] {
  if (last.speech === speech) return last.parts;
  const words = normalize(speech).split(' ').filter(Boolean);
  const parts: Heard[] = [];
  for (let i = 0; i < words.length; i++) {
    for (let size = 1; size <= 7 && i + size <= words.length; size++) {
      const heard = words.slice(i, i + size).join(' ');
      const sound = soundOf(heard);
      if (sound.length < 5) continue;
      if (sound.length > 40) break;
      parts.push({ heard, sound, size, letters: lettersOf(sound) });
    }
  }
  last = { speech, parts };
  return parts;
}

/** Procura nomes conhecidos dentro de uma fala, mesmo quando a transcrição os partiu ou juntou. */
export function heardNames(speech: string, names: string[], least = 0.8): HeardName[] {
  const parts = partsOf(speech);
  const found: HeardName[] = [];
  for (const name of names) {
    const sound = soundOf(name);
    // Nomes curtos soam como qualquer palavra.
    if (sound.length < 7) continue;
    const size = normalize(name).split(' ').length;
    const letters = lettersOf(sound);
    let best: HeardName | null = null;
    for (const p of parts) {
      if (Math.abs(p.size - size) > 2 || Math.abs(p.sound.length - sound.length) > 3) continue;
      const allowed = (1 - least) * Math.max(p.sound.length, sound.length) + 0.001;
      let extra = 0;
      let missing = 0;
      for (let k = 0; k < 27; k++) {
        const gap = p.letters[k]! - letters[k]!;
        if (gap > 0) extra += gap;
        else missing -= gap;
      }
      if (extra > allowed || missing > allowed) continue;
      const likeness = soundLikeness(p.sound, sound);
      if (likeness >= least && likeness > (best?.likeness ?? 0)) best = { name, heard: p.heard, likeness };
    }
    if (best) found.push(best);
  }
  return found.sort((a, b) => b.likeness - a.likeness);
}
