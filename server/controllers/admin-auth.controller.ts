import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { AdminAuthService, adminAuthService } from '../services/admin-auth.service.js';
import { PasswordResetService, passwordResetService } from '../services/password-reset.service.js';
import { UnauthorizedError } from '../utils/http-error.js';

export class AdminAuthController extends BaseController {
  constructor(
    private service: AdminAuthService = adminAuthService,
    private passwordReset: PasswordResetService = passwordResetService
  ) {
    super();
  }

  listAccounts = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.listAuthAccounts(req.user.id, req.user.email);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  invite = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.inviteUser(req.user.id, req.user.email, req.body);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  createPhoneUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.createPhoneUser(req.user.id, req.user.email, req.body);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  manageRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.manageRole(req.user.id, req.user.email, req.body);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  myRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.getMyRole(req.user.id, req.user.email);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  approvePasswordReset = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const { requestId, action, note, redirectTo } = req.body;
      const result =
        action === 'approve'
          ? await this.passwordReset.approve(requestId, req.user.id, redirectTo, note)
          : await this.passwordReset.reject(requestId, req.user.id, note);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };
}

export const adminAuthController = new AdminAuthController();
