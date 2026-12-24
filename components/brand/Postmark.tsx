import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import type { Verdict } from '@/lib/domain/verdict';

const GLYPH: Record<Verdict, string> = { go: '✓', skip: '✕', only_for: '◎' };

/**
 * A round ink postmark on a place you've been: "BEEN HERE" around the edge, your last verdict
 * and visit count in the middle. Like a passport stamp in your food scrapbook.
 */
export function Postmark({
  visits,
  verdict,
  className,
}: {
  visits: number;
  verdict: Verdict | null;
  className?: string;
}) {
  const id = 'sk-postmark-ring';
  return (
    <span
      role="img"
      aria-label={copy.place.postmarkLabel(visits)}
      className={cn('sk-postmark text-primary pointer-events-none block size-[84px]', className)}
    >
      <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
        <defs>
          <path id={id} d="M50,50 m-37,0 a37,37 0 1,1 74,0 a37,37 0 1,1 -74,0" />
        </defs>
        <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text
          fill="currentColor"
          fontSize="10"
          fontWeight="800"
          style={{ fontFamily: 'var(--font-sans)' }}
        >
          <textPath href={`#${id}`} textLength={230} lengthAdjust="spacing">{copy.place.postmarkRing}</textPath>
        </text>
        <text
          x="50"
          y={verdict ? 52 : 57}
          textAnchor="middle"
          fill="currentColor"
          fontSize={verdict ? 22 : 18}
          fontWeight="900"
        >
          {verdict ? GLYPH[verdict] : `×${visits}`}
        </text>
        {verdict ? (
          <text
            x="50"
            y="71"
            textAnchor="middle"
            fill="currentColor"
            fontSize="14"
            fontWeight="900"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            ×{visits}
          </text>
        ) : null}
      </svg>
    </span>
  );
}
