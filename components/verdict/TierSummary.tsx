import { cn } from '@/lib/cn';
import {
  breakdownText,
  tallyMarks,
  wentText,
  type PlaceSummary,
  type TallyMark,
  type TierCounts,
} from '@/lib/domain/summary';
import { TIER_SUMMARY_HEADING, TIERS, type Tier } from '@/lib/domain/tiers';

const headingTone: Record<Tier, string> = {
  friend: 'text-primary',
  following: 'text-following-fg',
  public: 'text-public-fg',
};

/**
 * Three rows: Friends / Following / Everyone, each with its own counts.
 * Never a combined number, never an average (PRODUCT_SPEC.md §6, rule 1).
 */
export function TierSummary({ summary }: { summary: PlaceSummary }) {
  return (
    <dl className="border-line bg-surface divide-line divide-y rounded-[var(--radius-card)] border">
      {TIERS.map((tier) => (
        <Row key={tier} tier={tier} counts={summary.tiers[tier]} />
      ))}
    </dl>
  );
}

function Row({ tier, counts }: { tier: Tier; counts: TierCounts | null }) {
  return (
    <div className="flex items-baseline gap-3 px-4 py-3">
      <dt
        className={cn('w-24 shrink-0 text-xs font-bold tracking-wide uppercase', headingTone[tier])}
      >
        {TIER_SUMMARY_HEADING[tier]}
      </dt>
      <dd className="min-w-0 flex-1">
        {counts ? (
          <>
            <span className="font-display text-lg font-semibold">{wentText(counts)}</span>
            <span className="text-muted ml-2 text-sm">{breakdownText(counts)}</span>
            <Tally counts={counts} />
          </>
        ) : (
          <span className="text-muted text-sm">No one yet</span>
        )}
      </dd>
    </div>
  );
}

/** Shape, colour and glyph per verdict: the text above says the same, this is the glance. */
const MARK: Record<TallyMark, { glyph: string; tone: string }> = {
  go: { glyph: '✓', tone: 'text-go' },
  only_for: { glyph: '◎', tone: 'text-onlyfor' },
  skip: { glyph: '✕', tone: 'text-skip' },
};
const TILTS = [-9, 5, -3, 8, -6, 3, -8, 6];

/**
 * One rubber-stamp mark per verdict in this tier, pressed in a slightly uneven row like a
 * stamp card. Only this tier's marks; tiers are never pooled.
 */
function Tally({ counts }: { counts: TierCounts }) {
  const { marks, more } = tallyMarks(counts);
  if (marks.length === 0) return null;
  return (
    <span aria-hidden className="sk-tally mt-1.5 flex flex-wrap items-center gap-1">
      {marks.map((m, i) => (
        <span
          key={i}
          style={{ rotate: `${TILTS[i % TILTS.length]}deg`, ['--i' as string]: i }}
          className={cn(
            'flex size-[22px] items-center justify-center rounded-full border-[1.5px] border-current text-[11px] leading-none font-black',
            MARK[m].tone,
          )}
        >
          {MARK[m].glyph}
        </span>
      ))}
      {more > 0 ? <span className="text-muted ml-0.5 text-xs font-semibold">+{more}</span> : null}
    </span>
  );
}
