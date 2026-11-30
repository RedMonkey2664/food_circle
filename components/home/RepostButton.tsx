'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from '@/components/interactive/Toast';
import { repostTag } from '@/lib/actions/tags';
import { copy } from '@/lib/copy';

/** One tap: their verdict, on your log, same day. */
export function RepostButton({ visitId, placeName }: { visitId: string; placeName: string }) {
  const t = copy.companions;
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await repostTag({ visitId });
          if (!r.ok) {
            toast(r.message);
            return;
          }
          navigator.vibrate?.([10, 40, 14]);
          toast(t.repostDone(placeName));
          router.refresh();
        })
      }
      className="bg-primary text-on-primary flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-transform duration-(--dur-tap) active:scale-95 disabled:opacity-60"
    >
      <span aria-hidden>↻</span>
      {pending ? t.reposting : t.repost}
    </button>
  );
}
