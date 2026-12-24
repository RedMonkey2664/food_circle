import { describe, expect, it } from 'vitest';
import {
  angleBetween,
  bboxAround,
  bearing,
  distanceM,
  pickStreetImage,
  type StreetImage,
} from './streetView';

const place = { lat: 18.9447, lng: 72.8277 };
const NOW = Date.UTC(2026, 11, 1);
const YEAR = 365.25 * 24 * 3600 * 1000;
// About 30 m south of the place.
const south = { lat: 18.9444, lng: 72.8277 };

const img = (over: Partial<StreetImage>): StreetImage => ({
  id: 'x',
  ...south,
  compass: 0,
  capturedAt: NOW - YEAR,
  isPano: false,
  ...over,
});

describe('geometry', () => {
  it('measures short distances', () => {
    expect(distanceM(place, south)).toBeGreaterThan(30);
    expect(distanceM(place, south)).toBeLessThan(35);
  });
  it('points north from the south', () => {
    expect(bearing(south, place)).toBeCloseTo(0, 0);
  });
  it('wraps angles', () => {
    expect(angleBetween(350, 10)).toBe(20);
    expect(angleBetween(90, 270)).toBe(180);
  });
  it('builds a west,south,east,north box', () => {
    const [w, s, e, n] = bboxAround(place).split(',').map(Number);
    expect(w).toBeLessThan(place.lng);
    expect(e).toBeGreaterThan(place.lng);
    expect(s).toBeLessThan(place.lat);
    expect(n).toBeGreaterThan(place.lat);
  });
});

describe('pickStreetImage', () => {
  it('returns null when nothing is close', () => {
    expect(pickStreetImage(place, [img({ lat: 18.95 })], NOW)).toBeNull();
  });
  it('skips photos facing away from the place', () => {
    expect(pickStreetImage(place, [img({ compass: 180 })], NOW)).toBeNull();
  });
  it('prefers a photo looking at the place over one looking sideways', () => {
    const facing = img({ id: 'facing', compass: 5 });
    const side = img({ id: 'side', compass: 85 });
    expect(pickStreetImage(place, [side, facing], NOW)?.id).toBe('facing');
  });
  it('prefers a flat photo over a panorama', () => {
    const pano = img({ id: 'pano', isPano: true });
    const flat = img({ id: 'flat' });
    expect(pickStreetImage(place, [pano, flat], NOW)?.id).toBe('flat');
  });
  it('prefers recent photos', () => {
    const old = img({ id: 'old', capturedAt: NOW - 8 * YEAR });
    const fresh = img({ id: 'fresh', capturedAt: NOW - YEAR });
    expect(pickStreetImage(place, [old, fresh], NOW)?.id).toBe('fresh');
  });
  it('accepts any direction when standing on the pin', () => {
    expect(pickStreetImage(place, [img({ ...place, compass: 200 })], NOW)).not.toBeNull();
  });
});
