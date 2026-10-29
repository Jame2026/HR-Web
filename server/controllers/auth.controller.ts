import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { AuthService, authService } from '../services/auth.service.js';
import { OtpService, otpService } from '../services/otp.service.js';
import { WebAuthnService, webAuthnService } from '../services/webauthn.service.js';
import { PasswordResetService, passwordResetService } from '../services/password-reset.service.js';
import { UnauthorizedError } from '../utils/http-error.js';

function requestMeta(req: Request) {
  return {
    userAgent: req.headers['user-agent'],
    ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket?.remoteAddress,
  };
}

export class AuthController extends BaseController {
  constructor(
    private service: AuthService = authService,
    private otp: OtpService = otpService,
    private webauthn: WebAuthnService = webAuthnService,
    private passwordReset: PasswordResetService = passwordResetService
  ) {
    super();
  }

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.login(req.body, requestMeta(req));
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.refresh(req.body.refreshToken, requestMeta(req));
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.logout(req.body?.refreshToken);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.requestPasswordReset(req.body, requestMeta(req));
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.resetPassword(req.body);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  previewResetToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.passwordReset.previewToken(req.params.token);
      if (!result) {
        return this.ok(res, { valid: false, email: null });
      }
      return this.ok(res, { valid: true, email: result.email });
    } catch (err) {
      next(err);
    }
  };

  requestPasswordReset = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { identifier, companyHp, honeypot, website } = req.body;
      const result = await this.passwordReset.requestReset({
        identifier,
        companyHp,
        honeypot,
        website,
        ip: requestMeta(req).ip,
      });
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  passwordResetStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.passwordReset.checkStatus(req.params.requestId);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  changePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.changePassword(req.user.id, req.body, req.user.sessionId);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  updatePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.setPassword(req.user.id, req.body.newPassword, req.user.sessionId);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  me = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.getCurrentUser(req.user.id, req.user.email);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.service.updateProfileMetadata(req.user.id, req.body.metadata);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  sendOtp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.otp.send(req.body.identifier, requestMeta(req).ip);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  verifyOtp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.otp.verify(req.body.identifier, req.body.otp, requestMeta(req).ip);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  webAuthnRegister = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.webauthn.register(req.user.id, req.user.email, req.body);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };

  webAuthnAuthenticate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const result = await this.webauthn.authenticate(req.user.id, req.user.email, req.body);
      return this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };
}

export const authController = new AuthController();
