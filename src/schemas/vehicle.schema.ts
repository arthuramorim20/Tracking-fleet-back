import { z } from "zod";

export const createVehicleSchema = z.object({
  plate: z.string().min(3).max(12),
  model: z.string().min(1),
  driverName: z.string().min(1).nullable().optional(),
  status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]).optional(),
});

export const updateVehicleSchema = createVehicleSchema.partial();

export const createPingSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  speedKmh: z.number().min(0).max(300).nullable().optional(),
  heading: z.number().min(0).max(360).nullable().optional(),
  recordedAt: z.string().datetime().optional(),
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
export type CreatePingInput = z.infer<typeof createPingSchema>;
