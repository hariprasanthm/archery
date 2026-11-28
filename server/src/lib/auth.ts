import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { HttpError } from './errors.js';

export interface AuthedRequest extends Request {
  userId: Types.ObjectId;
  role: 'user' | 'admin';
}

export function signToken(userId: string, tokenVersion: number) {
  return jwt.sign({ sub: userId, ver: tokenVersion }, config.jwtSecret, { expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'], algorithm: 'HS256' });
}

/** Verifies the bearer JWT and that it hasn't been revoked (token version bump on "log out everywhere"). */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const h = req.headers.authorization ?? '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!token) throw new HttpError(401, 'Authentication required');
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    } catch {
      throw new HttpError(401, 'Invalid or expired session');
    }
    if (!payload.sub || !Types.ObjectId.isValid(payload.sub)) throw new HttpError(401, 'Invalid session');
    const user = await User.findById(payload.sub, { tokenVersion: 1, role: 1 }).lean();
    if (!user || (user.tokenVersion ?? 0) !== payload.ver) throw new HttpError(401, 'Session revoked');
    (req as AuthedRequest).userId = user._id;
    (req as AuthedRequest).role = user.role as 'user' | 'admin';
    void User.updateOne({ _id: user._id }, { $set: { lastActiveAt: new Date() } }).exec();
    next();
  } catch (e) {
    next(e);
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if ((req as AuthedRequest).role !== 'admin') return next(new HttpError(403, 'Admin only'));
  next();
}
