// Username and name suggestions for onboarding (2026-12-11 walkthrough: every email sign-up
// was offered "new.user", which only the first person could take).

/** "Somya Soni" -> "somya.soni"; empty when nothing usable (under 3 characters). */
export function slugUsername(raw: string): string {
  const base = raw
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 20)
    .replace(/\.+$/, '');
  return base.length >= 3 ? base : '';
}

/** The placeholder name an email sign-up starts with (set by the database on sign-up). */
export const PLACEHOLDER_NAME = 'New user';

/** Where a username suggestion starts: the person's name, else their email's first part. */
export function usernameSeed(displayName: string, email: string | null | undefined): string {
  if (displayName && displayName !== PLACEHOLDER_NAME) {
    const fromName = slugUsername(displayName);
    if (fromName) return fromName;
  }
  const local = (email ?? '').split('@')[0] ?? '';
  return slugUsername(local.replace(/\+.*$/, ''));
}

/** "somya.soni_99@x.com" -> "Somya Soni"; empty if the email has no real name in it. */
export function nameFromEmail(email: string | null | undefined): string {
  const local = (email ?? '').split('@')[0]?.replace(/\+.*$/, '') ?? '';
  const words = local
    .split(/[._-]+/)
    .map((w) => w.replace(/\d+/g, ''))
    .filter((w) => /^[a-z]{2,}$/i.test(w));
  if (!words.length) return '';
  return words
    .slice(0, 3)
    .map((w) => w[0]?.toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
    .slice(0, 60);
}

/** Candidates to try in order: the seed, then the seed with a short number. */
export function usernameCandidates(seed: string, randoms: number[]): string[] {
  const base = seed || 'skooper';
  return [base, ...randoms.map((n) => `${base.slice(0, 20)}${n}`)];
}
