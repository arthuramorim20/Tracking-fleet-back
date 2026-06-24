import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import * as vehicleController from "../controllers/vehicleController.js";

export const vehicleRouter = Router();

vehicleRouter.get("/", asyncHandler(vehicleController.list));
vehicleRouter.post("/", asyncHandler(vehicleController.create));
vehicleRouter.get("/:id", asyncHandler(vehicleController.getOne));
vehicleRouter.patch("/:id", asyncHandler(vehicleController.update));
vehicleRouter.delete("/:id", asyncHandler(vehicleController.remove));

vehicleRouter.post("/:id/pings", asyncHandler(vehicleController.createPing));
vehicleRouter.get("/:id/pings", asyncHandler(vehicleController.listPings));
