/** What a link click needs to tell us to decide whether the page wave should play. */
export type WaveClick = {
  /** The link's resolved href (absolute). */
  href: string;
  /** The current page's absolute URL. */
  current: string;
  button: number;
  modified: boolean;
  /** The link's target attribute, if any. */
  target: string | null;
  download: boolean;
  /** The link opts out (a circle-transition link, or data-no-wave). */
  optOut: boolean;
};

/**
 * True when a click is an ordinary in-app navigation to a different page: same origin, plain
 * left click, same tab, not a download, and not just a jump within the same page.
 */
export function shouldWave(c: WaveClick): boolean {
  if (c.button !== 0 || c.modified || c.download || c.optOut) return false;
  if (c.target && c.target !== '_self') return false;
  let to: URL;
  let from: URL;
  try {
    to = new URL(c.href);
    from = new URL(c.current);
  } catch {
    return false;
  }
  if (to.origin !== from.origin) return false;
  if (!/^https?:$/.test(to.protocol)) return false;
  // Auth and API routes leave the app shell (full page loads / redirects).
  if (/^\/(api|auth)(\/|$)/.test(to.pathname)) return false;
  return to.pathname !== from.pathname || to.search !== from.search;
}
