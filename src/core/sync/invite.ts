export interface Invite {
  code: string;
  /** Endereço e chave pública do Supabase de quem convidou. */
  server: { url: string; key: string } | null;
}

const CODE = /\b([A-HJ-NP-Z2-9]{5})[- ]?([A-HJ-NP-Z2-9]{5})\b/i;

export const formatCode = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;

export function buildInviteLink(invite: Invite): string {
  const params = [`c=${invite.code}`];
  if (invite.server) {
    params.push(`u=${encodeURIComponent(invite.server.url)}`, `k=${encodeURIComponent(invite.server.key)}`);
  }
  return `cineshelf://convite?${params.join('&')}`;
}

export function inviteMessage(libraryName: string, invite: Invite): string {
  return [
    `Entre na nossa biblioteca "${libraryName}" no CineShelf.`,
    '',
    `Código: ${formatCode(invite.code)}`,
    '',
    'No CineShelf, abra Juntos, toque em "Tenho um convite" e cole esta mensagem inteira:',
    buildInviteLink(invite),
  ].join('\n');
}

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Aceita a mensagem inteira, só o link ou só o código. */
export function parseInvite(input: string): Invite | null {
  const link = /cineshelf:\/\/\/?convite\?(\S+)/i.exec(input);
  if (link) {
    const params = Object.fromEntries(
      link[1]!.split('&').map((p) => {
        const at = p.indexOf('=');
        return [p.slice(0, at), safeDecode(p.slice(at + 1))];
      }),
    );
    const code = CODE.exec(params.c ?? '');
    if (!code) return null;
    const server = isServer(params.u, params.k) ? { url: params.u!, key: params.k! } : null;
    return { code: (code[1]! + code[2]!).toUpperCase(), server };
  }
  // Fora do link, exige a linha "Código:" ou que a entrada seja só o código.
  const labelled = /c[oó]digo:\s*(\S+)/i.exec(input)?.[1] ?? input.trim();
  const code = labelled.length <= 12 ? CODE.exec(labelled) : null;
  return code ? { code: (code[1]! + code[2]!).toUpperCase(), server: null } : null;
}

/** Só HTTPS e nunca uma chave secreta, que daria acesso total ao banco. */
export function isServer(url?: string, key?: string): boolean {
  if (!url || !key || key.length < 20 || /^sb_secret_/.test(key)) return false;
  return /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(url);
}
