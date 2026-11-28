import { describe, expect, it } from 'vitest';
import { buildStories, STORY_MAX_SLIDES, type StorySource } from './stories';

const row = (
  visitId: string,
  author: string,
  visitedOn: string,
  tier: StorySource['tier'] = 'friend',
): StorySource => ({
  visitId,
  verdict: 'go',
  onlyForText: null,
  visitedOn,
  place: { id: `p-${visitId}`, name: `Place ${visitId}`, areaName: null },
  author: { id: author, username: author, displayName: author, avatarUrl: null },
  tier,
});

describe('buildStories', () => {
  const today = '2026-11-29';

  it('groups by author, drops old visits and rows without an author or place', () => {
    const stories = buildStories(
      [
        row('a1', 'asha', '2026-11-28'),
        row('a2', 'asha', '2026-11-20'),
        row('b1', 'bilal', '2026-09-01'), // too old
        { ...row('x', 'zed', '2026-11-28'), place: undefined },
        { ...row('y', 'zed', '2026-11-28'), author: undefined },
      ],
      today,
    );
    expect(stories.map((s) => s.author.id)).toEqual(['asha']);
    // Told in order: oldest of the kept slides first.
    expect(stories[0]?.slides.map((s) => s.visitId)).toEqual(['a2', 'a1']);
  });

  it('orders friends, then following, then everyone; newest first within a tier', () => {
    const stories = buildStories(
      [
        row('p1', 'pub', '2026-11-28', 'public'),
        row('f1', 'fol', '2026-11-28', 'following'),
        row('o1', 'oldfriend', '2026-11-10', 'friend'),
        row('n1', 'newfriend', '2026-11-27', 'friend'),
      ],
      today,
    );
    expect(stories.map((s) => s.author.id)).toEqual(['newfriend', 'oldfriend', 'fol', 'pub']);
  });

  it('keeps only the newest few slides and never repeats a visit', () => {
    const rows = Array.from({ length: STORY_MAX_SLIDES + 3 }, (_, i) =>
      row(`v${i}`, 'asha', `2026-11-${String(10 + i).padStart(2, '0')}`),
    );
    const stories = buildStories([...rows, rows[0] as StorySource], today);
    const ids = stories[0]?.slides.map((s) => s.visitId) ?? [];
    expect(ids).toHaveLength(STORY_MAX_SLIDES);
    expect(ids.at(-1)).toBe(`v${STORY_MAX_SLIDES + 2}`);
  });
});
