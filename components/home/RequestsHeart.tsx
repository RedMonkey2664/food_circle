import Link from 'next/link';
import { Avatar } from '@/components/social/Avatar';
import { requireOnboardedUser } from '@/lib/auth';
import { copy } from '@/lib/copy';
import { waitingRequests } from '@/lib/data/requests';

const ICON =
  'text-ink relative flex size-11 items-center justify-center rounded-full transition-transform duration-(--dur-tap) active:scale-90';

function Heart() {
  return (
    <svg width={25} height={25} viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 20.5s-7.5-4.6-9.6-9.2C.9 7.9 3 4.5 6.4 4.5c2.1 0 3.9 1.3 5.6 3.4 1.7-2.1 3.5-3.4 5.6-3.4 3.4 0 5.5 3.4 4 6.8-2.1 4.6-9.6 9.2-9.6 9.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** While the count loads: the plain heart, so the top bar never jumps. */
export function RequestsHeartFallback() {
  return (
    <Link href="/friends?tab=requests" aria-label={copy.interactive.requests} className={ICON}>
      <Heart />
    </Link>
  );
}

/**
 * Like Instagram's heart: a red badge with how many friend and follow requests are waiting,
 * and, when there are any, a bubble that pops under it as the app opens and fades by itself.
 */
export async function RequestsHeart() {
  const me = await requireOnboardedUser();
  const { count: requests, latest, tags } = await waitingRequests(me.id);
  // Requests and tags waiting for a repost both light up the heart.
  const count = requests + tags;
  const t = copy.interactive;
  return (
    <span className="relative">
      <Link href="/friends?tab=requests" aria-label={t.requestsLabel(count)} className={ICON}>
        <Heart />
        {count > 0 ? (
          <span
            aria-hidden
            className="absolute top-1.5 right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--c-bg)] bg-[#ff3040] px-1 text-[10px] leading-none font-bold text-white"
          >
            {count > 9 ? '9+' : count}
          </span>
        ) : null}
      </Link>
      {requests === 0 && tags > 0 ? (
        <span
          aria-hidden
          className="sk-req-bubble absolute top-full right-0 z-40 mt-1.5 flex items-center gap-1.5 rounded-2xl bg-[#ff3040] px-3 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/0.6)]"
        >
          <span aria-hidden>↻</span>
          {t.tagBubble(tags)}
        </span>
      ) : null}
      {requests > 0 && latest ? (
        <Link
          href="/friends?tab=requests"
          aria-hidden
          tabIndex={-1}
          className="sk-req-bubble absolute top-full right-0 z-40 mt-1.5 flex items-center gap-2 rounded-2xl bg-[#ff3040] py-1.5 pr-3 pl-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-[0_10px_24px_-10px_rgb(0_0_0/0.6)]"
        >
          <Avatar name={latest.displayName} url={latest.avatarUrl} size={24} />
          {t.requestBubble(latest.displayName, requests)}
        </Link>
      ) : null}
    </span>
  );
}
