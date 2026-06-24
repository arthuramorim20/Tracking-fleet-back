import { prisma } from "../lib/prisma.js";
import { NotFoundError } from "../lib/errors.js";
import type { CreateGeofenceInput, UpdateGeofenceInput } from "../schemas/geofence.schema.js";

export async function listGeofences() {
  return prisma.geofence.findMany({ orderBy: { createdAt: "asc" } });
}

export async function getGeofenceById(id: string) {
  const geofence = await prisma.geofence.findUnique({ where: { id } });
  if (!geofence) throw new NotFoundError("Geofence não encontrada");
  return geofence;
}

export async function createGeofence(input: CreateGeofenceInput) {
  return prisma.geofence.create({
    data: {
      name: input.name,
      geoJson: input.geoJson,
      alertOnEnter: input.alertOnEnter ?? true,
      alertOnExit: input.alertOnExit ?? true,
    },
  });
}

export async function updateGeofence(id: string, input: UpdateGeofenceInput) {
  await getGeofenceById(id);
  return prisma.geofence.update({ where: { id }, data: input });
}

export async function deleteGeofence(id: string) {
  await getGeofenceById(id);
  await prisma.geofence.delete({ where: { id } });
}

export async function listGeofenceEventsForVehicle(vehicleId: string, limit = 100) {
  return prisma.geofenceEvent.findMany({
    where: { vehicleId },
    include: { geofence: true },
    orderBy: { occurredAt: "desc" },
    take: limit,
  });
}
