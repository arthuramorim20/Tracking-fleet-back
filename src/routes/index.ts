import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { authRouter } from "./auth.routes.js";
import { vehicleRouter } from "./vehicle.routes.js";
import { geofenceRouter } from "./geofence.routes.js";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/vehicles", requireAuth, vehicleRouter);
apiRouter.use("/geofences", requireAuth, geofenceRouter);
