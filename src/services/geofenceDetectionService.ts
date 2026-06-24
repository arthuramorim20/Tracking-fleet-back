import * as turf from "@turf/turf";
import type { Polygon } from "geojson";
import { prisma } from "../lib/prisma.js";
import type { GeofenceAlertEvent } from "../types/realtime.js";

/**
 * Membership is derived fresh from the previous ping each time rather than
 * cached in memory, so the worker can restart at any point without losing
 * track of which vehicles were already inside which geofences.
 */
async function getPreviousMembership(vehicleId: string, geofenceId: string, beforeTime: Date): Promise<boolean> {
  const lastEvent = await prisma.geofenceEvent.findFirst({
    where: { vehicleId, geofenceId, occurredAt: { lt: beforeTime } },
    orderBy: { occurredAt: "desc" },
  });
  return lastEvent?.type === "ENTER";
}

export async function detectGeofenceTransitions(
  vehicleId: string,
  point: { lat: number; lng: number },
  recordedAt: Date,
): Promise<GeofenceAlertEvent[]> {
  const geofences = await prisma.geofence.findMany();
  if (geofences.length === 0) return [];

  const turfPoint = turf.point([point.lng, point.lat]);
  const events: GeofenceAlertEvent[] = [];

  for (const geofence of geofences) {
    const polygon = turf.polygon((geofence.geoJson as unknown as Polygon).coordinates);
    const isInside = turf.booleanPointInPolygon(turfPoint, polygon);
    const wasInside = await getPreviousMembership(vehicleId, geofence.id, recordedAt);

    if (isInside === wasInside) continue;

    const type = isInside ? "ENTER" : "EXIT";
    const shouldAlert = type === "ENTER" ? geofence.alertOnEnter : geofence.alertOnExit;
    if (!shouldAlert) continue;

    await prisma.geofenceEvent.create({
      data: { vehicleId, geofenceId: geofence.id, type, occurredAt: recordedAt },
    });

    events.push({
      vehicleId,
      geofenceId: geofence.id,
      geofenceName: geofence.name,
      type,
      occurredAt: recordedAt.toISOString(),
    });
  }

  return events;
}
