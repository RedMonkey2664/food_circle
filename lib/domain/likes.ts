/** Likes on a place: everyone, with friends shown separately beside it, and whether I liked it. */
export type PlaceLikes = { total: number; friends: number; mine: boolean };

export const NO_LIKES: PlaceLikes = { total: 0, friends: 0, mine: false };

/** Optimistic toggle: what the heart shows straight away, before the server answers. */
export function toggleLike(l: PlaceLikes, like: boolean): PlaceLikes {
  if (l.mine === like) return l;
  return { ...l, mine: like, total: Math.max(0, l.total + (like ? 1 : -1)) };
}

/** Fired on window when a place is saved to Want to go some other way (triple-tap). */
export const SAVED_EVENT = 'skoop:saved';
export type SavedEventDetail = { placeId: string };

/** Fired on window so every heart for a place updates when one of them (or a double-tap) changes. */
export const LIKE_EVENT = 'skoop:like';
export type LikeEventDetail = { placeId: string; likes: PlaceLikes };
