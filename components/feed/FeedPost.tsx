import Link from 'next/link';
import { LikeButton } from '@/components/interactive/LikeButton';
import { PlaceTaps } from '@/components/interactive/PlaceTaps';
import { WantToGoButton } from '@/components/place/WantToGoButton';
import { Avatar } from '@/components/social/Avatar';
import { PlusIcon } from '@/components/ui/icons';
import { RelationshipTag } from '@/components/verdict/RelationshipTag';
import type { VerdictCardData } from '@/components/verdict/VerdictCard';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';
import { OCCASION_LABEL, OCCASIONS, priceLabel, type Occasion } from '@/lib/domain/review';
import { visitAge } from '@/lib/domain/time';
import type { Ring } from '@/lib/domain/rings';
import { FoodRing } from './FoodRing';
import { PhotoSwipe } from './PhotoSwipe';
import { Poster } from './Poster';
import { SkoopVerdict, VerdictStamp } from './SkoopVerdict';
import { TaggedWith } from './TaggedWith';
import { RepostButton } from '@/components/home/RepostButton';

const t = copy.feed;
const isOccasion = (o: string): o is Occasion => (OCCASIONS as readonly string[]).includes(o);

/**
 * One verdict as an Instagram-style post: who (with their relationship tag, always), a square
 * picture (their photos, or a scrapbook poster), actions, and the caption. Double-tap the
 * picture to like the place, triple-tap to save it. Edge to edge on phones, a card on wider
 * screens. The verdict gets its own coloured block (SkoopVerdict) and a stamp on photos.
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
            <>
              <PhotoSwipe urls={photos} place={place.name} />
              <VerdictStamp verdict={data.verdict} />
            </>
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

      <div className="space-y-2.5 px-4 pt-1 pb-5 text-[15px] leading-snug">
        {/* The verdict, unmissable: what they said, what it means, the dishes that matter. */}
        <SkoopVerdict
          verdict={data.verdict}
          onlyForText={data.onlyForText}
          author={author.displayName}
          details={d}
        />
        {data.tags?.length ? <TaggedWith tags={data.tags} /> : null}
        {data.myTag === 'pending' ? (
          <div className="border-primary/40 bg-primary-soft flex flex-wrap items-center gap-2 rounded-[18px] border p-3">
            <p className="min-w-0 flex-1 text-sm font-semibold">
              {copy.companions.youWereTagged(author.displayName)}
            </p>
            <RepostButton visitId={data.visitId} placeName={place.name} />
            <Link
              href={`/log?place=${place.id}&date=${data.visitedOn}`}
              className="border-line bg-surface flex min-h-11 items-center rounded-full border px-3.5 text-sm font-semibold"
            >
              {copy.companions.ownVerdict}
            </Link>
          </div>
        ) : data.myTag === 'reposted' ? (
          <p className="text-go text-sm font-bold">✓ {copy.companions.youReposted}</p>
        ) : null}
        {d?.note ? (
          <details className="group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="flex gap-2">
                <span aria-hidden className="font-display text-muted -mt-1 text-3xl leading-none">
                  “
                </span>
                <span className="min-w-0">
                  <Link href={`/u/${author.username}`} className="font-semibold">
                    {author.displayName}
                  </Link>{' '}
                  <span className="line-clamp-3 inline whitespace-pre-line group-open:line-clamp-none">
                    {d.note}
                  </span>
                  {d.note.length > 140 ? (
                    <span className="text-muted block text-sm group-open:hidden">{t.more}</span>
                  ) : null}
                </span>
              </span>
            </summary>
          </details>
        ) : null}
        {extras.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {extras.map((x) => (
              <li
                key={x}
                className="border-line text-ink/80 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
              >
                {x}
              </li>
            ))}
          </ul>
        ) : null}
        {data.authorBadges?.length ? (
          <p className="text-muted text-xs">{data.authorBadges.slice(0, 2).join(' · ')}</p>
        ) : null}
      </div>
    </article>
  );
}
