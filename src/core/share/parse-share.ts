export interface SharePayload {
  id: string;
  /** URL canônica, sem parâmetros de rastreamento. */
  url: string | null;
  /** Texto que veio junto, já sem a URL. */
  text: string;
}

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

/**
 * Remove o que muda a cada compartilhamento (igsh, utm…), para que o mesmo
 * Reel seja sempre reconhecido como o mesmo link.
 */
export function canonicalUrl(raw: string): string | null {
  const m = /^https?:\/\/([^/?#\s]+)([^?#\s]*)(\?[^#\s]*)?/i.exec(raw.trim());
  if (!m) return null;
  const host = m[1]!.toLowerCase().replace(/^(www|m)\./, '');
  const path = m[2]!.replace(/[).,;!]+$/, '').replace(/\/+$/, '');
  if (host === 'instagram.com' || host === 'instagr.am') {
    const reel = /^(?:\/(?!share\/)[^/]+)?\/(reels?|p|tv)\/([\w-]+)/.exec(path);
    if (reel) {
      const kind = reel[1] === 'reels' ? 'reel' : reel[1];
      return `https://www.instagram.com/${kind}/${reel[2]}/`;
    }
    return `https://www.instagram.com${path}/`;
  }
  const query = (m[3] ?? '')
    .slice(1)
    .split('&')
    .filter((p) => p && !/^(utm_\w+|igsh|igshid|fbclid|si|feature)=/i.test(p))
    .join('&');
  return `https://${host}${path}${query ? `?${query}` : ''}`;
}

export function isInstagram(url: string | null): boolean {
  return !!url && /^https:\/\/www\.instagram\.com\//.test(url);
}

export function parseShare(input: { id: string; url?: string | null; text?: string | null }): SharePayload {
  const text = input.text ?? '';
  const found = [...(input.url ? [input.url] : []), ...(text.match(URL_RE) ?? [])];
  const urls = found.map(canonicalUrl).filter((u): u is string => u !== null);
  return {
    id: input.id,
    url: urls.find(isInstagram) ?? urls[0] ?? null,
    text: text.replace(URL_RE, ' ').replace(/[ \t]+/g, ' ').trim(),
  };
}
