import type { Tier } from './tiers';
import type { Verdict } from './verdict';

// Stories (2026-11-29, Instagram-style phone UI): each person's recent verdicts as a row of
// rings above the feed. Built from feed rows the viewer can already see (RLS), so a story
// never shows anything the feed would not.

export type StorySlide = {
  visitId: string;
  verdict: Verdict;
  onlyForText: string | null;
  visitedOn: string;
  place: { id: string; name: string; areaName: string | null };
  note: string | null;
  photoUrl: string | null;
  saved: boolean;
};

export type Story = {
  author: { id: string; username: string; displayName: string; avatarUrl: string | null };
  tier: Tier | null;
  slides: StorySlide[];
};

export type StorySource = {
  visitId: string;
  verdict: Verdict;
  onlyForText: string | null;
  visitedOn: string;
  place?: { id: string; name: string; areaName: string | null };
  author?: { id?: string; username: string; displayName: string; avatarUrl: string | null };
  tier?: Tier;
  details?: { note: string | null; photos: { url: string }[] };
  saved?: boolean;
};

export const STORY_DAYS = 30;
export const STORY_MAX_SLIDES = 5;
const TIER_ORDER: Record<Tier, number> = { friend: 0, following: 1, public: 2 };

/**
 * One story per author with verdicts in the last STORY_DAYS days (newest first, at most
 * STORY_MAX_SLIDES each). Stories are ordered friends first, then following, then the rest
 * (tiers stay in order, never mixed into one ranking), and within a tier by latest verdict.
 */
export function buildStories(rows: readonly StorySource[], today: string): Story[] {
  const cutoff = Date.parse(today) - STORY_DAYS * 86_400_000;
  const byAuthor = new Map<string, Story & { latest: number; first: number }>();
  const seen = new Set<string>();
  rows.forEach((r, i) => {
    if (!r.author?.id || !r.place || seen.has(r.visitId)) return;
    const at = Date.parse(r.visitedOn);
    if (Number.isNaN(at) || at < cutoff) return;
    seen.add(r.visitId);
    let s = byAuthor.get(r.author.id);
    if (!s) {
      s = {
        author: {
          id: r.author.id,
          username: r.author.username,
          displayName: r.author.displayName,
          avatarUrl: r.author.avatarUrl,
        },
        tier: r.tier ?? null,
        slides: [],
        latest: at,
        first: i,
      };
      byAuthor.set(r.author.id, s);
    }
    s.latest = Math.max(s.latest, at);
    s.slides.push({
      visitId: r.visitId,
      verdict: r.verdict,
      onlyForText: r.onlyForText,
      visitedOn: r.visitedOn,
      place: r.place,
      note: r.details?.note ?? null,
      photoUrl: r.details?.photos[0]?.url ?? null,
      saved: r.saved ?? false,
    });
  });
  return [...byAuthor.values()]
    .sort(
      (a, b) =>
        (a.tier ? TIER_ORDER[a.tier] : 3) - (b.tier ? TIER_ORDER[b.tier] : 3) ||
        b.latest - a.latest ||
        a.first - b.first,
    )
    .map(({ author, tier, slides }) => ({
      author,
      tier,
      // Oldest first inside a story, like a day told in order; keep the newest few.
      slides: slides
        .sort((x, y) => Date.parse(y.visitedOn) - Date.parse(x.visitedOn))
        .slice(0, STORY_MAX_SLIDES)
        .reverse(),
    }));
}
