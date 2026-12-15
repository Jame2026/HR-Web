import type { RequestHandler } from 'express';
import { authorizeLayoutKey } from '../services/storage-layout-access.js';

/**
 * Checks keys in the private/public layout (deny by default) and marks the request
 * so the older per-prefix guards, which only know the previous paths, are skipped.
 */
export const storageLayoutAccess: RequestHandler = async (req, res, next) => {
  try {
    const action = req.route?.path === '/delete' ? 'write' : 'read';
    res.locals.storageLayoutChecked = await authorizeLayoutKey(req, req.body.key as string, action);
    return next();
  } catch (error) { return next(error); }
};

/** Runs an older-path guard only for keys outside the new layout. */
export const legacyStorageGuard = (guard: RequestHandler): RequestHandler => (req, res, next) =>
  res.locals.storageLayoutChecked ? next() : guard(req, res, next);
