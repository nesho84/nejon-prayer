import { distanceKm } from '@/utils/location';

const VIENNA = { latitude: 48.2085, longitude: 16.3721 };
const KAABA = { latitude: 21.4225, longitude: 39.8262 };

describe('distanceKm', () => {
  it('is 0 for the same point', () => {
    expect(distanceKm(VIENNA, VIENNA)).toBe(0);
  });

  it('measures about 111.2 km for 1° of latitude', () => {
    expect(distanceKm(VIENNA, { ...VIENNA, latitude: VIENNA.latitude + 1 })).toBeCloseTo(111.2, 1);
  });

  it('measures Vienna to the Kaaba as about 3,637 km, the same both ways', () => {
    expect(distanceKm(VIENNA, KAABA)).toBeCloseTo(3636.9, 0);
    expect(distanceKm(KAABA, VIENNA)).toBeCloseTo(distanceKm(VIENNA, KAABA), 6);
  });
});
