import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import * as authController from "../controllers/authController.js";

export const authRouter = Router();

authRouter.post("/login", asyncHandler(authController.login));
