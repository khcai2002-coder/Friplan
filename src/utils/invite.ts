export function parseJoinHash(hash: string): string | null {
  return /^#\/join\/([A-Za-z0-9_-]{24,})$/.exec(hash)?.[1] ?? null;
}

export function buildInviteLink(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/#/join/${token}`;
}

// Only use the invite hash locally. Never navigate to a pasted host.
export function inviteHashFromLink(link: string): string | null {
  try {
    const { protocol, hash } = new URL(link.trim());
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    return parseJoinHash(hash) ? hash : null;
  } catch {
    return null;
  }
}
