const AUTHORITY_HAS_USERINFO = /^https:\/\/[^/?#]*@/i;

export function testBannerUrl(value: string | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || AUTHORITY_HAS_USERINFO.test(trimmed)) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
    return null;
  }
  return trimmed;
}

export function testBannerHost(url: string): string {
  return new URL(url).host;
}
