import "dotenv/config";
import * as turf from "@turf/turf";
import type { Feature, LineString } from "geojson";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const API_BASE_URL = process.env.SIMULATOR_API_URL ?? "http://localhost:4001/api";
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@fleet.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "admin123";
const TICK_INTERVAL_MS = 3000;

/**
 * Each route is a short LineString that passes near both seeded geofences
 * (depot + restricted zone) so running the simulator visibly triggers
 * ENTER/EXIT events as well as plain movement.
 */
const ROUTES: Record<number, Feature<LineString>> = {
  0: turf.lineString([
    [-46.6600, -23.5650],
    [-46.6540, -23.5615],
    [-46.6450, -23.5550],
    [-46.6310, -23.5445],
    [-46.6250, -23.5400],
  ]),
  1: turf.lineString([
    [-46.6250, -23.5400],
    [-46.6310, -23.5445],
    [-46.6450, -23.5550],
    [-46.6540, -23.5615],
    [-46.6600, -23.5650],
  ]),
  2: turf.lineString([
    [-46.6700, -23.5700],
    [-46.6600, -23.5650],
    [-46.6540, -23.5615],
    [-46.6450, -23.5560],
  ]),
  3: turf.lineString([
    [-46.6450, -23.5560],
    [-46.6500, -23.5610],
    [-46.6565, -23.5615],
    [-46.6540, -23.5615],
  ]),
  4: turf.lineString([
    [-46.6280, -23.5420],
    [-46.6310, -23.5445],
    [-46.6350, -23.5470],
    [-46.6380, -23.5500],
  ]),
};

interface SimulatedVehicle {
  id: string;
  plate: string;
  route: Feature<LineString>;
  routeLengthKm: number;
  distanceAlongKm: number;
  speedKmh: number;
}

async function login(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });

  if (!response.ok) {
    throw new Error(`Login failed: ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as { token: string };
  return data.token;
}

function computeHeading(route: Feature<LineString>, distanceAlongKm: number, routeLengthKm: number): number {
  const here = turf.along(route, distanceAlongKm, { units: "kilometers" });
  const aheadDistance = Math.min(distanceAlongKm + 0.05, routeLengthKm);
  const ahead = turf.along(route, aheadDistance, { units: "kilometers" });

  // turf.bearing returns -180..180; the API expects a compass heading in 0..360.
  const bearing = turf.bearing(here, ahead);
  return (bearing + 360) % 360;
}

async function tick(token: string, vehicle: SimulatedVehicle): Promise<void> {
  vehicle.distanceAlongKm += (vehicle.speedKmh * TICK_INTERVAL_MS) / 1000 / 3600;

  if (vehicle.distanceAlongKm >= vehicle.routeLengthKm) {
    vehicle.distanceAlongKm = 0;
  }

  const position = turf.along(vehicle.route, vehicle.distanceAlongKm, { units: "kilometers" });
  const [lng, lat] = position.geometry.coordinates as [number, number];
  const heading = computeHeading(vehicle.route, vehicle.distanceAlongKm, vehicle.routeLengthKm);

  const response = await fetch(`${API_BASE_URL}/vehicles/${vehicle.id}/pings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ lat, lng, speedKmh: vehicle.speedKmh, heading }),
  });

  if (!response.ok) {
    console.error(`[simulate] ${vehicle.plate} ping rejected: ${response.status} ${await response.text()}`);
    return;
  }

  console.log(`[simulate] ${vehicle.plate} -> (${lat.toFixed(5)}, ${lng.toFixed(5)}) @ ${vehicle.speedKmh.toFixed(0)} km/h`);
}

async function main() {
  const token = await login();
  const vehicles = await prisma.vehicle.findMany({ orderBy: { createdAt: "asc" } });

  if (vehicles.length === 0) {
    console.error("[simulate] no vehicles found — run `pnpm --filter server seed` first");
    process.exit(1);
  }

  const simulated: SimulatedVehicle[] = vehicles.map((vehicle, index) => {
    const route = ROUTES[index % Object.keys(ROUTES).length] as Feature<LineString>;
    return {
      id: vehicle.id,
      plate: vehicle.plate,
      route,
      routeLengthKm: turf.length(route, { units: "kilometers" }),
      distanceAlongKm: Math.random() * turf.length(route, { units: "kilometers" }),
      speedKmh: 30 + Math.random() * 30,
    };
  });

  console.log(`[simulate] driving ${simulated.length} vehicle(s) every ${TICK_INTERVAL_MS}ms — Ctrl+C to stop`);

  setInterval(() => {
    for (const vehicle of simulated) {
      tick(token, vehicle).catch((err) => console.error(`[simulate] tick failed for ${vehicle.plate}:`, err));
    }
  }, TICK_INTERVAL_MS);
}

main().catch((err) => {
  console.error("[simulate] failed to start:", err);
  process.exit(1);
});
