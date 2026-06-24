import type { Request, Response } from "express";
import { createGeofenceSchema, updateGeofenceSchema } from "../schemas/geofence.schema.js";
import * as geofenceService from "../services/geofenceService.js";

export async function list(_req: Request, res: Response): Promise<void> {
  const geofences = await geofenceService.listGeofences();
  res.json(geofences);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const geofence = await geofenceService.getGeofenceById(req.params.id as string);
  res.json(geofence);
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = createGeofenceSchema.parse(req.body);
  const geofence = await geofenceService.createGeofence(input);
  res.status(201).json(geofence);
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = updateGeofenceSchema.parse(req.body);
  const geofence = await geofenceService.updateGeofence(req.params.id as string, input);
  res.json(geofence);
}

export async function remove(req: Request, res: Response): Promise<void> {
  await geofenceService.deleteGeofence(req.params.id as string);
  res.status(204).send();
}
