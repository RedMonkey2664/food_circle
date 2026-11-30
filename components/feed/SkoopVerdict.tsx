import { GoIcon, OnlyForIcon, SkipIcon } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import type { VisitDetails } from '@/lib/data/details';
import { postDishes } from '@/lib/domain/review';
import { VERDICT_LABEL, type Verdict } from '@/lib/domain/verdict';

/** Per-verdict colours, written out so Tailwind sees every class. Text always says it too. */
const TONE: Record<
  Verdict,
  { box: string; ink: string; ring: string; chip: string; Icon: typeof GoIcon }
> = {
  go: {
    box: 'bg-go-soft border-go',
    ink: 'text-go',
    ring: 'border-go text-go',
    chip: 'border-go/40 text-go',
    Icon: GoIcon,
  },
  skip: {
    box: 'bg-skip-soft border-skip',
    ink: 'text-skip',
    ring: 'border-skip text-skip',
    chip: 'border-skip/40 text-skip',
    Icon: SkipIcon,
  },
  only_for: {
    box: 'bg-onlyfor-soft border-onlyfor',
    ink: 'text-onlyfor',
    ring: 'border-onlyfor text-onlyfor',
    chip: 'border-onlyfor/40 text-onlyfor',
    Icon: OnlyForIcon,
  },
};

function Dishes({ title, items, chip }: { title: string; items: string[]; chip: string }) {
  if (!items.length) return null;
  return (
    <div className="mt-2.5">
      <p className="text-ink/70 text-[11px] font-bold tracking-wider uppercase">{title}</p>
      <ul className="mt-1 flex flex-wrap gap-1.5">
        {items.map((d) => (
          <li
            key={d}
            className={cn(
              'bg-surface rounded-full border px-2.5 py-0.5 text-sm font-semibold',
              chip,
            )}
          >
            {d}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The verdict on a friend's post, made unmissable (2026-12-01, human request): a coloured block
 * with the verdict, what it means, and the dishes that matter for that verdict. GO calls out
 * what to try; ONLY FOR lists just the dishes worth it; SKIP says what to avoid.
 */
export function SkoopVerdict({
  verdict,
  onlyForText,
  author,
  details,
}: {
  verdict: Verdict;
  onlyForText?: string | null;
  author: string;
  details?: VisitDetails;
}) {
  const c = TONE[verdict];
  const t = copy.feed;
  const { tryThese, skipThese } = postDishes(verdict, details?.dishes ?? [], onlyForText);
  return (
    <div className={cn('rounded-[18px] border-l-4 px-3.5 py-3', c.box)}>
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            'bg-surface flex size-10 shrink-0 items-center justify-center rounded-full border-2',
            c.ring,
          )}
        >
          <c.Icon size={22} strokeWidth={2.4} />
        </span>
        <div className="min-w-0">
          <p className={cn('text-xl leading-none font-black tracking-wide', c.ink)}>
            {VERDICT_LABEL[verdict]}
          </p>
          <p className="text-ink/75 mt-1 truncate text-xs font-medium">
            {t.verdictBy(author, t.tagline[verdict])}
          </p>
        </div>
      </div>
      {verdict === 'only_for' ? (
        <Dishes title={t.onlyForThese} items={tryThese} chip={c.chip} />
      ) : (
        <>
          <Dishes title={t.tryThese} items={tryThese} chip={TONE.go.chip} />
          <Dishes title={t.skipThese} items={skipThese} chip={TONE.skip.chip} />
        </>
      )}
    </div>
  );
}

/** The verdict stamped on a post's photo, so it reads at a glance while scrolling. */
export function VerdictStamp({ verdict }: { verdict: Verdict }) {
  const c = TONE[verdict];
  return (
    <span
      aria-hidden
      className={cn(
        'bg-surface/92 pointer-events-none absolute top-3 left-3 z-[1] inline-flex -rotate-6 items-center gap-1.5 rounded-[10px] border-[3px] px-2.5 py-1 text-sm font-black tracking-[0.1em] uppercase shadow-[0_6px_16px_-8px_rgb(0_0_0/0.6)] backdrop-blur-sm',
        c.ring,
      )}
    >
      <c.Icon size={16} strokeWidth={2.6} />
      {VERDICT_LABEL[verdict]}
    </span>
  );
}

const PILL: Record<Verdict, string> = {
  go: 'bg-go-soft text-go',
  skip: 'bg-skip-soft text-skip',
  only_for: 'bg-onlyfor-soft text-onlyfor',
};

/**
 * The compact verdict for smaller cards (place pages, profiles, diary): a coloured pill with
 * the verdict and what it means, plus the dishes that matter, shown without a tap.
 */
export function VerdictPill({
  verdict,
  onlyForText,
  details,
}: {
  verdict: Verdict;
  onlyForText?: string | null;
  details?: VisitDetails;
}) {
  const c = TONE[verdict];
  const t = copy.feed;
  const { tryThese, skipThese } = postDishes(verdict, details?.dishes ?? [], onlyForText);
  const lines =
    verdict === 'only_for'
      ? [{ label: t.onlyForThese, items: tryThese, chip: c.chip }]
      : [
          { label: t.tryThese, items: tryThese, chip: TONE.go.chip },
          { label: t.skipThese, items: skipThese, chip: TONE.skip.chip },
        ];
  return (
    <div className="min-w-0">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm',
          PILL[verdict],
        )}
      >
        <c.Icon size={17} strokeWidth={2.4} aria-hidden />
        <span className="font-black tracking-wide">{VERDICT_LABEL[verdict]}</span>
        <span className="text-ink/70 text-xs font-medium">· {t.tagline[verdict]}</span>
      </span>
      {lines
        .filter((l) => l.items.length)
        .map((l) => (
          <p key={l.label} className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted font-bold tracking-wider uppercase">{l.label}</span>
            {l.items.map((d) => (
              <span key={d} className={cn('rounded-full border px-2 py-0.5 font-semibold', l.chip)}>
                {d}
              </span>
            ))}
          </p>
        ))}
    </div>
  );
}
