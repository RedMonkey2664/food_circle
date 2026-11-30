'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from '@/components/interactive/Toast';
import { Avatar } from '@/components/social/Avatar';
import { tagFriends } from '@/lib/actions/tags';
import { cn } from '@/lib/cn';
import { copy } from '@/lib/copy';

export type TaggableFriend = { id: string; name: string; avatarUrl: string | null };

/**
 * Tag friends who were with you (2026-12-01): tap their faces, then save. Used right after
 * logging (the + flow) and on the visit's edit page. Tagged friends can repost it in one tap.
 */
export function TagFriends({
  visitId,
  friends,
  initial = [],
  reposted = [],
}: {
  visitId: string;
  friends: TaggableFriend[];
  /** Already tagged. */
  initial?: string[];
  /** Tagged friends who already reposted it (shown with a ✓). */
  reposted?: string[];
}) {
  const t = copy.companions;
  const router = useRouter();
  const [saved, setSaved] = useState<string[]>(initial);
  const [picked, setPicked] = useState<string[]>(initial);
  const [pending, start] = useTransition();
  const changed = picked.length !== saved.length || picked.some((id) => !saved.includes(id));

  function toggle(id: string) {
    navigator.vibrate?.(6);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  function save() {
    start(async () => {
      const r = await tagFriends({ visitId, friendIds: picked });
      if (!r.ok) {
        toast(t.failed);
        return;
      }
      navigator.vibrate?.(12);
      toast(t.saved(picked.length));
      setSaved(picked);
      router.refresh();
    });
  }

  return (
    <div>
      <p className="font-semibold">
        <span aria-hidden>👥 </span>
        {t.pickTitle}
      </p>
      <p className="text-muted text-xs">{t.pickHint}</p>
      {friends.length === 0 ? (
        <p className="text-muted mt-2 text-sm">
          {t.noFriends}{' '}
          <Link href="/friends?tab=find" className="text-primary font-semibold">
            {t.findFriends}
          </Link>
        </p>
      ) : (
        <>
          <ul className="-mx-1 mt-2 flex [scrollbar-width:none] gap-1 overflow-x-auto px-1 pb-1">
            {friends.map((f) => {
              const on = picked.includes(f.id);
              return (
                <li key={f.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => toggle(f.id)}
                    aria-pressed={on}
                    aria-label={t.tagLabel(f.name, on)}
                    className="flex w-[68px] flex-col items-center gap-1 rounded-2xl py-1.5 transition-transform duration-(--dur-tap) active:scale-95"
                  >
                    <span
                      className={cn(
                        'relative rounded-full p-[3px] transition-colors duration-(--dur-quick)',
                        on ? 'bg-primary' : 'bg-line',
                      )}
                    >
                      <span className="bg-surface block rounded-full p-[2px]">
                        <Avatar name={f.name} url={f.avatarUrl} size={44} />
                      </span>
                      {on ? (
                        <span
                          aria-hidden
                          className="bg-primary text-on-primary border-surface absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border-2 text-[11px] font-black"
                        >
                          ✓
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        'w-full truncate text-center text-xs',
                        on ? 'font-bold' : 'text-muted',
                      )}
                    >
                      {f.name.split(' ')[0]}
                    </span>
                    {reposted.includes(f.id) ? (
                      <span className="text-go -mt-1 text-[10px] font-bold">✓ {t.reposted}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {changed ? (
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="bg-ink text-bg mt-2 min-h-11 w-full rounded-full px-4 text-sm font-bold disabled:opacity-60"
            >
              {pending ? t.saving : t.save(picked.length)}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
