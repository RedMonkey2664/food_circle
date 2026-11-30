import Link from 'next/link';
import { LikeButton } from '@/components/interactive/LikeButton';
import { PlaceTaps } from '@/components/interactive/PlaceTaps';
import { WantToGoButton } from '@/components/place/WantToGoButton';
import { Avatar } from '@/components/social/Avatar';
import { PlusIcon } from '@/components/ui/icons';
import { RelationshipTag } from '@/components/verdict/RelationshipTag';
import type { VerdictCardData } from '@/components/verdict/VerdictCard';
import { VerdictLabel } from '@/components/verdict/VerdictLabel';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { OCCASION_LABEL, OCCASIONS, priceLabel, type Occasion } from '@/lib/domain/review';
import { visitAge } from '@/lib/domain/time';
import type { Ring } from '@/lib/domain/rings';
import { FoodRing } from './FoodRing';
import { PhotoSwipe } from './PhotoSwipe';
import { Poster } from './Poster';

const t = copy.feed;
const isOccasion = (o: string): o is Occasion => (OCCASIONS as readonly string[]).includes(o);

/**
 * One verdict as an Instagram-style post: who (with their relationship tag, always), a square
 * picture (their photos, or a scrapbook poster), actions, and the caption. Double-tap the
 * picture to save the place. Edge to edge on phones, a card on wider screens.
 */
export function FeedPost({ data, ring = 'donut' }: { data: VerdictCardData; ring?: Ring }) {
  const place = data.place;
  const author = data.author;
  if (!place || !author) return null;
  const d = data.details;
  const photos = d?.photos.map((p) => p.url) ?? [];
  const extras = [
    d?.pricePerHead != null ? priceLabel(d.pricePerHead) : null,
    ...(d?.occasions.filter(isOccasion).map((o) => OCCASION_LABEL[o]) ?? []),
  ].filter(Boolean);

  return (
    <article
      data-reveal=""
      data-post=""
      tabIndex={-1}
      aria-label={`${author.displayName}, ${place.name}`}
      className={cn(
        'sk-post md:bg-surface -mx-4 bg-[var(--c-bg)] outline-none md:mx-0 md:overflow-hidden md:rounded-[var(--radius-card)] md:border',
        data.tier === 'friend' ? 'md:border-primary/30' : 'md:border-line',
      )}
    >
      <header className="flex items-center gap-2.5 px-4 py-2.5">
        <Link href={`/u/${author.username}`} className="shrink-0" aria-label={author.displayName}>
          {/* Their food ring; friends' is thicker (card weight follows trust). */}
          <FoodRing
            kind={ring}
            size={34}
            ring={data.tier === 'friend' ? 4 : 2.5}
            gap={2}
            gapClass="bg-[var(--c-bg)] md:bg-surface"
          >
            <Avatar name={author.displayName} url={author.avatarUrl} size={34} />
          </FoodRing>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link href={`/u/${author.username}`} className="truncate text-sm font-semibold">
              {author.displayName}
            </Link>
            {data.tier ? <RelationshipTag tier={data.tier} group={data.groupName} /> : null}
          </div>
          <Link href={`/place/${place.id}`} className="text-muted block truncate text-xs">
            {place.name}
            {place.areaName ? `, ${place.areaName}` : ''}
          </Link>
        </div>
        <span className="text-muted shrink-0 text-xs">{visitAge(data.visitedOn)}</span>
      </header>

      <PlaceTaps placeId={place.id} placeName={place.name} fromVisit={data.visitId}>
        <div className="relative aspect-square w-full overflow-hidden md:aspect-[4/3]">
          {photos.length ? (
            <PhotoSwipe urls={photos} place={place.name} />
          ) : (
            <Poster
              verdict={data.verdict}
              onlyForText={data.onlyForText}
              placeName={place.name}
              areaName={place.areaName}
            />
          )}
        </div>
      </PlaceTaps>

      <div className="flex items-center gap-1 px-2 pt-1">
        {data.likes ? (
          <LikeButton placeId={place.id} placeName={place.name} initial={data.likes} />
        ) : null}
        {data.saved !== undefined ? (
          <WantToGoButton
            placeId={place.id}
            initialSaved={data.saved}
            fromVisit={data.visitId}
            variant="icon"
          />
        ) : null}
        <Link
          href={`/log?place=${place.id}`}
          aria-label={t.logToo}
          className="text-ink flex size-11 items-center justify-center rounded-full transition-transform duration-(--dur-tap) active:scale-90"
        >
          <PlusIcon size={24} />
        </Link>
        <Link
          href={`/place/${place.id}`}
          data-open-place=""
          className="text-primary ml-auto px-2 py-2 text-sm font-semibold"
        >
          {t.openPlace} →
        </Link>
      </div>

      <div className="space-y-1.5 px-4 pb-5 text-[15px] leading-snug">
        <p>
          <Link href={`/u/${author.username}`} className="font-semibold">
            {author.displayName}
          </Link>{' '}
          <span className="text-muted">{t.said}</span>{' '}
          <VerdictLabel verdict={data.verdict} onlyForText={data.onlyForText} />
        </p>
        {d?.note ? (
          <details className="group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="line-clamp-2 whitespace-pre-line group-open:line-clamp-none">
                {d.note}
              </span>
              {d.note.length > 110 ? (
                <span className="text-muted text-sm group-open:hidden">{t.more}</span>
              ) : null}
            </summary>
          </details>
        ) : null}
        {d?.dishes.length ? (
          <ul className="flex flex-wrap gap-1.5 pt-0.5">
            {d.dishes.map((x) => (
              <li
                key={x.name}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  x.verdict === 'go' ? 'bg-go-soft text-go' : 'bg-skip-soft text-skip',
                )}
              >
                {x.name} · {x.verdict === 'go' ? 'Go' : 'Skip'}
              </li>
            ))}
          </ul>
        ) : null}
        {extras.length ? <p className="text-muted text-sm">{extras.join(' · ')}</p> : null}
        {data.authorBadges?.length ? (
          <p className="text-muted text-xs">{data.authorBadges.slice(0, 2).join(' · ')}</p>
        ) : null}
      </div>
    </article>
  );
}
