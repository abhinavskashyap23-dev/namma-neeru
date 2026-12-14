import { describe, expect, it } from 'vitest';
import { LOCALITY_NAMES } from '../src/data/localities.js';
import { bandFor, estimateDistanceKm } from '../src/services/pricing.js';

describe('Distance and price bands', () => {
  it('P1 puts each distance in the right band, including the edges', () => {
    expect([0, 5, 5.1, 10, 10.1].map(bandFor)).toEqual(['0-5', '0-5', '5-10', '5-10', null]);
  });
  it('P2 gives the same distance in both directions and zero to itself', () => {
    expect(estimateDistanceKm('HSR Layout', 'Hebbal')).toBe(estimateDistanceKm('Hebbal', 'HSR Layout'));
    for (const name of LOCALITY_NAMES) expect(estimateDistanceKm(name, name)).toBe(0);
  });
  it('P3 rejects unknown localities', () => {
    expect(() => estimateDistanceKm('HSR Layout', 'Mysuru')).toThrow('Mysuru');
  });
});
