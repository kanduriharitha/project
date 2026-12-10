import type { GeoLocation, ReliefCentre } from "@/types";

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers using the Haversine formula.
 */
export function calculateDistanceKm(
  a: Pick<GeoLocation, "lat" | "lng">,
  b: Pick<GeoLocation, "lat" | "lng">
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function findNearestReliefCentre(
  target: Pick<GeoLocation, "lat" | "lng">,
  centres: ReliefCentre[]
): { centre: ReliefCentre | null; distanceKm: number } {
  if (centres.length === 0) {
    return { centre: null, distanceKm: 0 };
  }

  let best = centres[0];
  let bestDist = calculateDistanceKm(target, centres[0].location);

  for (let i = 1; i < centres.length; i += 1) {
    const dist = calculateDistanceKm(target, centres[i].location);
    if (dist < bestDist) {
      best = centres[i];
      bestDist = dist;
    }
  }

  return { centre: best, distanceKm: bestDist };
}

/**
 * Estimates perpendicular/segment proximity (km) from a hazard midpoint to the straight line between origin and destination.
 */
export function segmentProximityKm(
  origin: Pick<GeoLocation, "lat" | "lng">,
  destination: Pick<GeoLocation, "lat" | "lng">,
  point: Pick<GeoLocation, "lat" | "lng">
): number {
  const distToOrigin = calculateDistanceKm(origin, point);
  const distToDest = calculateDistanceKm(destination, point);
  const corridorLen = calculateDistanceKm(origin, destination);

  if (corridorLen < 1) {
    return Math.min(distToOrigin, distToDest);
  }

  // Approximate triangle height using Heron's formula if point projects near the segment
  const s = (distToOrigin + distToDest + corridorLen) / 2;
  const areaSq = Math.max(0, s * (s - distToOrigin) * (s - distToDest) * (s - corridorLen));
  const area = Math.sqrt(areaSq);
  const perpKm = (2 * area) / corridorLen;

  // Check if point lies substantially outside the bounding corridor
  const maxEndpointDist = Math.max(distToOrigin, distToDest);
  if (maxEndpointDist > corridorLen + 15) {
    return Math.min(distToOrigin, distToDest);
  }

  return Math.round(perpKm * 10) / 10;
}
