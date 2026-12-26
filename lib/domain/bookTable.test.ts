import { describe, expect, it } from 'vitest';
import { bookingLink, canBookTable, deviceFrom } from './bookTable';

const WEB = 'https://www.district.in/search?tabId=DINING&search=Cafe%20%26%20Cream%20%231';

describe('booking links', () => {
  it('opens the website on a computer', () => {
    expect(bookingLink('district', 'Cafe & Cream #1', 'desktop')).toEqual({
      href: WEB,
      store: null,
    });
    expect(bookingLink('swiggy', 'Any', 'desktop').href).toBe('https://www.swiggy.com/dineout');
  });

  it('opens the app on Android, or its Play Store page', () => {
    const { href } = bookingLink('district', 'Cafe & Cream #1', 'android');
    expect(href).toBe(
      'intent://www.district.in/search?tabId=DINING&search=Cafe%20%26%20Cream%20%231' +
        '#Intent;scheme=https;package=com.application.zomato.district;' +
        'S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.application.zomato.district;end',
    );
    expect(bookingLink('swiggy', 'Any', 'android').href).toContain('package=in.swiggy.android;');
  });

  it('keeps the web address on iPhone (it opens the app) and offers the App Store', () => {
    expect(bookingLink('district', 'Cafe & Cream #1', 'ios')).toEqual({
      href: WEB,
      store: 'https://apps.apple.com/in/app/id6670536058',
    });
  });
});

describe('deviceFrom', () => {
  it('tells phones, iPads and computers apart', () => {
    expect(deviceFrom('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe('android');
    expect(deviceFrom('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', 5)).toBe('ios');
    expect(deviceFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 5)).toBe('ios');
    expect(deviceFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 0)).toBe('desktop');
    expect(deviceFrom('Mozilla/5.0 (Windows NT 10.0; Win64)', 10)).toBe('desktop');
  });
});

describe('canBookTable', () => {
  it('is for open, sit-down places', () => {
    expect(canBookTable({ type: 'bar', status: 'confirmed' })).toBe(true);
    expect(canBookTable({ type: 'street_stall', status: 'confirmed' })).toBe(false);
    expect(canBookTable({ type: 'cafe', status: 'closed' })).toBe(false);
    expect(canBookTable({ type: 'cafe', status: 'unverified', source: 'overture' })).toBe(true);
    expect(canBookTable({ type: 'cafe', status: 'unverified', source: 'user' })).toBe(false);
  });
});
