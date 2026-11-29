import { foodFor, Sticker } from '@/components/brand/Sticker';
import { cn } from '@/lib/cn';
import { VERDICT_LABEL, type Verdict } from '@/lib/domain/verdict';

/** Paper and ink per verdict (text always says the verdict too; colour is never the only cue). */
export const POSTER: Record<Verdict, { paper: string; ink: string; dots: string }> = {
  go: { paper: 'bg-tint-green', ink: 'text-go', dots: 'rgb(21 128 61 / 0.16)' },
  skip: { paper: 'bg-tint-red', ink: 'text-skip', dots: 'rgb(201 42 42 / 0.15)' },
  only_for: { paper: 'bg-tint-amber', ink: 'text-onlyfor', dots: 'rgb(161 98 7 / 0.16)' },
};

/**
 * The picture for a verdict that has no photo: a scrapbook page with the place's food
 * sticker, the place name and a rubber-stamped verdict. Decorative; the post says it in text.
 */
export function Poster({
  verdict,
  onlyForText,
  placeName,
  areaName,
  size = 'post',
  className,
}: {
  verdict: Verdict;
  onlyForText?: string | null;
  placeName: string;
  areaName?: string | null;
  size?: 'post' | 'story' | 'tile';
  className?: string;
}) {
  const c = POSTER[verdict];
  const big = size === 'story';
  const tile = size === 'tile';
  return (
    <div
      aria-hidden
      className={cn(
        'relative flex size-full flex-col items-center justify-center overflow-hidden text-center',
        c.paper,
        className,
      )}
      style={{
        backgroundImage: `radial-gradient(circle, ${c.dots} 1.3px, transparent 1.8px)`,
        backgroundSize: tile ? '7px 7px' : '11px 11px',
      }}
    >
      <Sticker
        name={foodFor(placeName)}
        size={tile ? 56 : big ? 170 : 132}
        tilt={placeName.length % 2 ? 9 : -9}
      />
      {/* Stories and tiles carry the name elsewhere (or not at all). */}
      {tile || big ? null : (
        <>
          <p
            className={cn(
              'font-display text-ink mt-4 max-w-[88%] leading-tight font-semibold text-balance',
              big ? 'text-4xl' : 'text-2xl',
            )}
          >
            {placeName}
          </p>
          {areaName ? <p className="text-ink/60 mt-1 text-sm">{areaName}</p> : null}
        </>
      )}
      <span
        className={cn(
          'absolute -rotate-12 font-black tracking-[0.12em] uppercase',
          c.ink,
          tile
            ? 'top-1.5 right-1.5 text-[10px]'
            : big
              ? 'top-[14%] right-[8%] text-2xl'
              : 'top-5 right-5 text-lg',
        )}
      >
        <span
          className={cn(
            'bg-surface/40 inline-block border-current',
            tile ? 'rounded-[4px] border-2 px-1' : 'rounded-[10px] border-[3px] px-2.5 py-0.5',
          )}
        >
          {VERDICT_LABEL[verdict]}
        </span>
      </span>
      {onlyForText && !tile && !big ? (
        <p
          className={cn('text-onlyfor mt-2 max-w-[80%] font-semibold', big ? 'text-lg' : 'text-sm')}
        >
          only for {onlyForText}
        </p>
      ) : null}
    </div>
  );
}
