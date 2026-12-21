import { Request, Response } from 'express';
import { publicService } from '../services/public.service.js';
import { asyncHandler } from '../../../../utils/async-handler.js';

export class PublicController {
  getInfo = asyncHandler(async (_req: Request, res: Response) => {
    const info = await publicService.getPublicSystemInfo();
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ success: true, data: info });
  });
}

export const publicController = new PublicController();
