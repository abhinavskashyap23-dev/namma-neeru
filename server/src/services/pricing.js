import { LOCALITIES } from '../data/localities.js';
import { PriceCap } from '../models/PriceCap.js';

const ROAD_FACTOR = 1.3; // roads are longer than a straight line
const EARTH_KM = 6371;
const rad = (deg) => (deg * Math.PI) / 180;

export function estimateDistanceKm(fromName, toName) {
  const from = LOCALITIES.find((l) => l.name === fromName);
  const to = LOCALITIES.find((l) => l.name === toName);
  if (!from || !to) throw new Error(`Unknown locality: ${from ? toName : fromName}`);
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_KM * Math.asin(Math.sqrt(h)) * ROAD_FACTOR * 10) / 10;
}

/** The order only sets prices up to 10 km, so anything further has no band. */
export function bandFor(km) {
  if (km <= 5) return '0-5';
  if (km <= 10) return '5-10';
  return null;
}

export async function capFor(capacity, km) {
  const band = bandFor(km);
  if (!band) return null;
  const cap = await PriceCap.findOne({ capacity, band });
  return cap && { band, amount: cap.amount };
}
