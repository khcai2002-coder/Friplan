export function buildVersion(commit: string | undefined, time = new Date()) {
  const sha = commit || 'dev';
  return { sha, short: sha.slice(0, 7), builtAt: time.toISOString() };
}
