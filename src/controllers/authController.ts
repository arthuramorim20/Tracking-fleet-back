import type { Request, Response } from "express";
import { loginSchema } from "../schemas/auth.schema.js";
import * as authService from "../services/authService.js";

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const result = await authService.login(input);
  res.json(result);
}
