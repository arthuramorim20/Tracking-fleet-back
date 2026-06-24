import { prisma } from "../lib/prisma.js";
import { NotFoundError, ConflictError } from "../lib/errors.js";
import { getIngestionChannel, LOCATION_ROUTING_KEY } from "../lib/rabbitmq.js";
import { env } from "../lib/env.js";
import type { CreatePingInput, CreateVehicleInput, UpdateVehicleInput } from "../schemas/vehicle.schema.js";

export async function listVehicles() {
  return prisma.vehicle.findMany({ orderBy: { createdAt: "asc" } });
}

export async function getVehicleById(id: string) {
  const vehicle = await prisma.vehicle.findUnique({ where: { id } });
  if (!vehicle) throw new NotFoundError("Veículo não encontrado");
  return vehicle;
}

export async function createVehicle(input: CreateVehicleInput) {
  const existing = await prisma.vehicle.findUnique({ where: { plate: input.plate } });
  if (existing) throw new ConflictError("Já existe um veículo com essa placa");

  return prisma.vehicle.create({
    data: {
      plate: input.plate,
      model: input.model,
      driverName: input.driverName ?? null,
      status: input.status ?? "ACTIVE",
    },
  });
}

export async function updateVehicle(id: string, input: UpdateVehicleInput) {
  await getVehicleById(id);
  return prisma.vehicle.update({ where: { id }, data: input });
}

export async function deleteVehicle(id: string) {
  await getVehicleById(id);
  await prisma.vehicle.delete({ where: { id } });
}

/**
 * Ingestion never touches Postgres directly. Publishing to RabbitMQ and
 * returning immediately is what lets this endpoint absorb bursty,
 * high-frequency GPS traffic without backpressure from the database —
 * the worker (src/worker.ts) drains the queue at its own pace.
 */
export async function publishLocationPing(vehicleId: string, input: CreatePingInput) {
  await getVehicleById(vehicleId);

  const channel = await getIngestionChannel();
  const message = {
    vehicleId,
    lat: input.lat,
    lng: input.lng,
    speedKmh: input.speedKmh ?? null,
    heading: input.heading ?? null,
    recordedAt: input.recordedAt ?? new Date().toISOString(),
  };

  channel.publish(env.RABBITMQ_EXCHANGE, LOCATION_ROUTING_KEY, Buffer.from(JSON.stringify(message)), {
    contentType: "application/json",
    persistent: true,
  });

  return { accepted: true as const };
}

export async function listPingsForVehicle(vehicleId: string, limit = 200) {
  await getVehicleById(vehicleId);
  const pings = await prisma.locationPing.findMany({
    where: { vehicleId },
    orderBy: { recordedAt: "desc" },
    take: limit,
  });
  return pings.toReversed();
}

export async function getLatestPositions() {
  const vehicles = await prisma.vehicle.findMany({
    include: {
      pings: { orderBy: { recordedAt: "desc" }, take: 1 },
    },
  });

  return vehicles.map((vehicle) => ({
    ...vehicle,
    lastPing: vehicle.pings[0] ?? null,
    pings: undefined,
  }));
}
