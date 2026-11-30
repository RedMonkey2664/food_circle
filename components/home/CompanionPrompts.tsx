import Link from 'next/link';
import { VerdictPill } from '@/components/feed/SkoopVerdict';
import { ActionButton } from '@/components/social/ActionButton';
import { Avatar } from '@/components/social/Avatar';
import { respondCompanion } from '@/lib/actions/places';
import { copy } from '@/lib/copy';
import { myCompanionTags } from '@/lib/data/diary';
import { RepostButton } from './RepostButton';

/**
 * Friends tagged you (2026-12-01, was P5-08): "Asha tagged you at Kyani, said GO". Repost copies
 * their verdict to your log in one tap; "My own verdict" opens the log sheet for that place and
 * day; "Not me" dismisses it. The tag itself never gives points.
 */
export async function CompanionPrompts() {
  const tags = await myCompanionTags();
  if (tags.length === 0) return null;
  const t = copy.companions;
  return (
    <ul className="mt-3 space-y-2.5">
      {tags.map((tag) => (
        <li
          key={tag.visitId}
          className="border-primary/30 bg-surface rounded-[var(--radius-card)] border p-3.5 shadow-[0_12px_28px_-20px_rgb(0_0_0/0.6)]"
        >
          <div className="flex items-start gap-3">
            <Link href={`/u/${tag.byUsername}`} className="shrink-0">
              <Avatar name={tag.byName} url={tag.byAvatarUrl} size={40} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">
                <span className="font-semibold">{t.taggedYou(tag.byName)}</span>{' '}
                <Link href={`/place/${tag.placeId}`} className="text-muted">
                  {t.at(tag.placeName)}
                </Link>
              </p>
              {tag.verdict ? (
                <div className="mt-1.5">
                  <VerdictPill verdict={tag.verdict} onlyForText={tag.onlyForText} />
                </div>
              ) : null}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <RepostButton visitId={tag.visitId} placeName={tag.placeName} />
            <ActionButton
              action={respondCompanion}
              fields={{ visitId: tag.visitId, placeId: tag.placeId, date: tag.visitedOn, add: '1' }}
              label={t.ownVerdict}
              variant="secondary"
            />
            <ActionButton
              action={respondCompanion}
              fields={{ visitId: tag.visitId, add: '0' }}
              label={t.dismiss}
              variant="ghost"
            />
          </div>
          <p className="text-muted mt-2 text-xs">{t.repostHint}</p>
        </li>
      ))}
    </ul>
  );
}
