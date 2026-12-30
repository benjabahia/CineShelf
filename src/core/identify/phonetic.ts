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

function distance(a: string, b: string, limit: number): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > limit) return limit + 1;
    row = next;
  }
  return row[b.length]!;
}

/** 0 a 1, a partir dos sons já calculados. */
export function soundLikeness(a: string, b: string): number {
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

/** Procura nomes conhecidos dentro de uma fala, mesmo quando a transcrição os partiu ou juntou. */
export function heardNames(speech: string, names: string[], least = 0.8): HeardName[] {
  const words = normalize(speech).split(' ').filter(Boolean);
  const wanted = names
    .map((name) => ({ name, sound: soundOf(name), size: normalize(name).split(' ').length }))
    // Nomes curtos soam como qualquer palavra.
    .filter((n) => n.sound.length >= 7);
  const best = new Map<string, HeardName>();
  for (let i = 0; i < words.length; i++) {
    for (let n = 1; n <= 7 && i + n <= words.length; n++) {
      const heard = words.slice(i, i + n).join(' ');
      const sound = soundOf(heard);
      if (sound.length < 5) continue;
      if (sound.length > 40) break;
      for (const w of wanted) {
        if (Math.abs(n - w.size) > 2 || Math.abs(sound.length - w.sound.length) > 3) continue;
        const likeness = soundLikeness(sound, w.sound);
        if (likeness >= least && likeness > (best.get(w.name)?.likeness ?? 0)) best.set(w.name, { name: w.name, heard, likeness });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.likeness - a.likeness);
}
