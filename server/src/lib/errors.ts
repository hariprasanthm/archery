import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new HttpError(400, m, d);
export const notFound = (m = 'Not found') => new HttpError(404, m);
export const forbidden = (m = 'Forbidden') => new HttpError(403, m);
export const conflict = (m: string) => new HttpError(409, m);

/** Wraps async handlers so rejections reach the error middleware. */
export const ah =
  <T extends Request>(fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: T, res: Response, next: NextFunction) =>
    fn(req, res, next).catch(next);

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation failed', details: err.flatten() });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  const e = err as { code?: number; name?: string; message?: string };
  if (e?.code === 11000) return res.status(409).json({ error: 'Duplicate record' });
  if (e?.name === 'ValidationError' || e?.name === 'CastError') {
    return res.status(400).json({ error: e.message });
  }
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
}

export const isDupKey = (e: unknown) => (e as { code?: number })?.code === 11000;
