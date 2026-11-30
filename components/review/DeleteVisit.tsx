'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from '@/components/interactive/Toast';
import { deleteVisit } from '@/lib/actions/visits';
import { copy } from '@/lib/copy';

/**
 * Delete a whole visit (verdict and everything on it). Two steps, in the page rather than a
 * browser dialog: the first tap explains exactly what goes, the second deletes.
 */
export function DeleteVisit({ visitId }: { visitId: string }) {
  const t = copy.review;
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function confirm() {
    setError(null);
    start(async () => {
      const r = await deleteVisit(visitId);
      if (!r.ok) {
        setError(r.message);
        return;
      }
      navigator.vibrate?.(15);
      toast(t.deletedVisit);
      router.replace(`/place/${r.data.placeId}`);
    });
  }

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="text-skip min-h-11 text-sm font-semibold"
      >
        {t.deleteVisit}
      </button>
    );
  }

  return (
    <div
      // Bring the whole box (and its buttons) clear of the bottom bar when it opens.
      ref={(el) => el?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
      role="alertdialog"
      aria-labelledby="delete-visit-title"
      aria-describedby="delete-visit-body"
      className="border-skip rounded-[var(--radius-card)] border-2 p-4"
    >
      <h2 id="delete-visit-title" className="font-semibold">
        {t.deleteVisitTitle}
      </h2>
      <p id="delete-visit-body" className="text-muted mt-1 text-sm">
        {t.deleteVisitBody}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={confirm}
          disabled={pending}
          className="border-skip bg-skip-soft text-skip min-h-11 rounded-full border-2 px-4 text-sm font-bold disabled:opacity-60"
        >
          {pending ? t.deleting : t.deleteVisitYes}
        </button>
        <button
          type="button"
          onClick={() => setAsking(false)}
          disabled={pending}
          autoFocus
          className="border-line min-h-11 rounded-full border px-4 text-sm font-semibold"
        >
          {t.deleteVisitNo}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-skip mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
