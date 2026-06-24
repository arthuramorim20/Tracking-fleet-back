import type { NextFunction, Request, Response } from "express";

type AsyncRouteHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

/**
 * Express 5 forwards rejected promises to the error middleware automatically,
 * but wrapping explicitly keeps controllers readable and protects us if a
 * route is ever downgraded to a plain sync-style handler by mistake.
 */
export function asyncHandler(handler: AsyncRouteHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
}
