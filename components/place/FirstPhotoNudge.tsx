import Link from 'next/link';
import { Sticker } from '@/components/brand/Sticker';
import { buttonClass } from '@/components/ui/Button';
import { copy } from '@/lib/copy';

/** Shown on a place with no photos at all: one calm invitation to add the first one. */
export function FirstPhotoNudge({ placeId, name }: { placeId: string; name: string }) {
  const t = copy.placeAbout;
  return (
    <div className="border-line mt-4 flex items-start gap-3 rounded-[var(--radius-card)] border border-dashed p-3">
      <Sticker name="camera-hand" size={44} tilt={-8} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{t.firstPhotoTitle}</p>
        <p className="text-muted text-sm text-pretty">{t.firstPhotoBody(name)}</p>
        <Link
          href={`/log?place=${placeId}`}
          className={buttonClass({ variant: 'secondary', className: 'mt-2 text-sm' })}
        >
          {t.firstPhotoCta}
        </Link>
      </div>
    </div>
  );
}
