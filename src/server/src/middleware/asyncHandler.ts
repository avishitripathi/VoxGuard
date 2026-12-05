import type { Request, Response, NextFunction, RequestHandler } from "express";

// Sends any error from an async controller to the central errorHandler
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };