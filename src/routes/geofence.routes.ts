import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import * as geofenceController from "../controllers/geofenceController.js";

export const geofenceRouter = Router();

geofenceRouter.get("/", asyncHandler(geofenceController.list));
geofenceRouter.post("/", asyncHandler(geofenceController.create));
geofenceRouter.get("/:id", asyncHandler(geofenceController.getOne));
geofenceRouter.patch("/:id", asyncHandler(geofenceController.update));
geofenceRouter.delete("/:id", asyncHandler(geofenceController.remove));
