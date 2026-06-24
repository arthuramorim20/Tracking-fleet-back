import { z } from "zod";

const geoJsonPolygonSchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(z.array(z.tuple([z.number(), z.number()]))),
});

export const createGeofenceSchema = z.object({
  name: z.string().min(1),
  geoJson: geoJsonPolygonSchema,
  alertOnEnter: z.boolean().optional(),
  alertOnExit: z.boolean().optional(),
});

export const updateGeofenceSchema = createGeofenceSchema.partial();

export type CreateGeofenceInput = z.infer<typeof createGeofenceSchema>;
export type UpdateGeofenceInput = z.infer<typeof updateGeofenceSchema>;
