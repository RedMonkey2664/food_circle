// "Book a table" links to Swiggy Dineout and District, Zomato's dining-out app
// (docs/PLACES_DATA.md §9). Plain links: no offers are fetched or copied.
import type { PlaceType } from './place';

const BOOKABLE: readonly PlaceType[] = ['restaurant', 'cafe', 'bar', 'bakery'];

/** A sit-down kind of place that is open. Hidden for places a user added that nobody confirmed. */
export function canBookTable(place: {
  type: PlaceType;
  status: string;
  source?: string | null;
}): boolean {
  if (!BOOKABLE.includes(place.type)) return false;
  if (place.status === 'unverified') return place.source !== 'user';
  return place.status === 'confirmed';
}

export type Device = 'android' | 'ios' | 'desktop';

export function deviceFrom(userAgent: string, touchPoints: number): Device {
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  // iPads say they are Macs; Macs have no touch screen.
  if (/macintosh/i.test(userAgent) && touchPoints > 1) return 'ios';
  return 'desktop';
}

export type BookingApp = 'swiggy' | 'district';

const APPS: Record<
  BookingApp,
  { web: (name: string) => string; androidPackage: string; appStore: string }
> = {
  swiggy: {
    // Dineout has no search link, so this opens its front page.
    web: () => 'https://www.swiggy.com/dineout',
    androidPackage: 'in.swiggy.android',
    appStore: 'https://apps.apple.com/in/app/id989540920',
  },
  district: {
    web: (name) => `https://www.district.in/search?tabId=DINING&search=${encodeURIComponent(name)}`,
    androidPackage: 'com.application.zomato.district',
    appStore: 'https://apps.apple.com/in/app/id6670536058',
  },
};

/**
 * Where the button goes.
 * Desktop: the website. Android: the app, or its Play Store page when it isn't installed.
 * iPhone: the same web address opens the app when installed, else the website. Apple gives
 * pages no dependable way to tell, so the App Store link is offered separately (`store`).
 */
export function bookingLink(
  app: BookingApp,
  name: string,
  device: Device,
): { href: string; store: string | null } {
  const { web, androidPackage, appStore } = APPS[app];
  const url = web(name);
  if (device === 'ios') return { href: url, store: appStore };
  if (device === 'desktop') return { href: url, store: null };
  const fallback = encodeURIComponent(
    `https://play.google.com/store/apps/details?id=${androidPackage}`,
  );
  const href = `intent://${url.replace('https://', '')}#Intent;scheme=https;package=${androidPackage};S.browser_fallback_url=${fallback};end`;
  return { href, store: null };
}
