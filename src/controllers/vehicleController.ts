import type { Request, Response } from "express";
import { createPingSchema, createVehicleSchema, updateVehicleSchema } from "../schemas/vehicle.schema.js";
import * as fleetService from "../services/fleetService.js";

export async function list(_req: Request, res: Response): Promise<void> {
  const vehicles = await fleetService.getLatestPositions();
  res.json(vehicles);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const vehicle = await fleetService.getVehicleById(req.params.id as string);
  res.json(vehicle);
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = createVehicleSchema.parse(req.body);
  const vehicle = await fleetService.createVehicle(input);
  res.status(201).json(vehicle);
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = updateVehicleSchema.parse(req.body);
  const vehicle = await fleetService.updateVehicle(req.params.id as string, input);
  res.json(vehicle);
}

export async function remove(req: Request, res: Response): Promise<void> {
  await fleetService.deleteVehicle(req.params.id as string);
  res.status(204).send();
}

export async function createPing(req: Request, res: Response): Promise<void> {
  const input = createPingSchema.parse(req.body);
  const result = await fleetService.publishLocationPing(req.params.id as string, input);
  res.status(202).json(result);
}

export async function listPings(req: Request, res: Response): Promise<void> {
  const limit = req.query.limit ? Number(req.query.limit) : undefined;
  const pings = await fleetService.listPingsForVehicle(req.params.id as string, limit);
  res.json(pings);
}
