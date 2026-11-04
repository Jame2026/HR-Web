import { routeParam } from '../utils/route-param.js';
import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { AuthService, authService } from '../services/auth.service.js';
import { OtpService, otpService } from '../services/otp.service.js';
import { WebAuthnService, webAuthnService } from '../services/webauthn.service.js';
import { PasswordResetService, passwordResetService } from '../services/password-reset.service.js';
import type {
  LoginDTO, RefreshSessionDTO, ForgotPasswordDTO, ResetPasswordDTO,
  ChangePasswordDTO, OtpSendDTO, OtpVerifyDTO,
} from '../validators/auth.validator.js';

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
    private passwordReset: PasswordResetService = passwordResetService,
  ) {
    super();
  }

  // ── Public ────────────────────────────────────────────────────────────────

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.login(req.body as LoginDTO, requestMeta(req)));
    } catch (err) { next(err); }
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.refresh((req.body as RefreshSessionDTO).refreshToken, requestMeta(req)));
    } catch (err) { next(err); }
  };

  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.logout(req.body?.refreshToken));
    } catch (err) { next(err); }
  };

  forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.requestPasswordReset(req.body as ForgotPasswordDTO, requestMeta(req)));
    } catch (err) { next(err); }
  };

  resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.resetPassword(req.body as ResetPasswordDTO));
    } catch (err) { next(err); }
  };

  requestPasswordReset = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.passwordReset.requestReset({
        identifier: req.body.identifier,
        companyHp:  req.body.companyHp,
        honeypot:   req.body.honeypot,
        website:    req.body.website,
        ip:         requestMeta(req).ip,
      }));
    } catch (err) { next(err); }
  };

  passwordResetStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.passwordReset.checkStatus(routeParam(req.params.requestId));
      return this.ok(res, result);
    } catch (err) { next(err); }
  };

  previewResetToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.passwordReset.previewToken(routeParam(req.params.token));
      return this.ok(res, result ? { valid: true, email: result.email } : { valid: false, email: null });
    } catch (err) { next(err); }
  };

  sendOtp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.otp.send((req.body as OtpSendDTO).identifier, requestMeta(req).ip));
    } catch (err) { next(err); }
  };

  verifyOtp = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { identifier, otp } = req.body as OtpVerifyDTO;
      return this.ok(res, await this.otp.verify(identifier, otp, requestMeta(req).ip));
    } catch (err) { next(err); }
  };

  // ── Authenticated (requireUser middleware guarantees req.user exists) ──────

  me = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.getCurrentUser(req.user!.id, req.user!.email));
    } catch (err) { next(err); }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.updateProfileMetadata(req.user!.id, req.body.metadata));
    } catch (err) { next(err); }
  };

  changePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.changePassword(req.user!.id, req.body as ChangePasswordDTO, req.user!.sessionId));
    } catch (err) { next(err); }
  };

  updatePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.service.setPassword(req.user!.id, (req.body as ChangePasswordDTO).newPassword, req.user!.sessionId));
    } catch (err) { next(err); }
  };

  webAuthnRegister = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.webauthn.register(req.user!.id, req.user!.email, req.body));
    } catch (err) { next(err); }
  };

  webAuthnAuthenticate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      return this.ok(res, await this.webauthn.authenticate(req.user!.id, req.user!.email, req.body));
    } catch (err) { next(err); }
  };
}

export const authController = new AuthController();
