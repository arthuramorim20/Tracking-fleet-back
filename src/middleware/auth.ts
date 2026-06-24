import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../lib/errors.js";
import { verifyAuthToken, type AuthTokenPayload } from "../lib/jwt.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Token de acesso ausente");
  }

  const token = header.slice("Bearer ".length);

  try {
    req.user = verifyAuthToken(token);
    next();
  } catch {
    throw new UnauthorizedError("Token de acesso inválido ou expirado");
  }
}
