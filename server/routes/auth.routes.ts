import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { adminAuthController } from '../controllers/admin-auth.controller.js';
import { adminRolesRoutes } from './admin-roles.routes.js';
import { validate } from '../middleware/validation.middleware.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  authLoginLimiter,
  dynamicOtpLimiter,
  dynamicPasswordResetLimiter,
} from '../middleware/rate-limit.middleware.js';
import {
  LoginSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  ChangePasswordSchema,
  RefreshSessionSchema,
  OtpSendSchema,
  OtpVerifySchema,
  WebAuthnSchema,
  UpdateProfileSchema,
  PasswordResetRequestSchema,
  ApprovePasswordResetSchema,
  InviteUserSchema,
  CreatePhoneUserSchema,
  ManageRoleSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Public Auth routes with brute-force rate limiters
router.post('/login', authLoginLimiter, validate(LoginSchema), authController.login);
router.post('/refresh', validate(RefreshSessionSchema), authController.refresh);
router.post('/logout', authController.logout);
// Dynamic password reset and OTP limiters — limits read live from Settings
router.post('/forgot-password', dynamicPasswordResetLimiter, validate(ForgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', dynamicPasswordResetLimiter, validate(ResetPasswordSchema), authController.resetPassword);
router.post('/password-reset/request', dynamicPasswordResetLimiter, validate(PasswordResetRequestSchema), authController.requestPasswordReset);
router.get('/password-reset/status/:requestId', authController.passwordResetStatus);
router.get('/reset-password/preview/:token', dynamicPasswordResetLimiter, authController.previewResetToken);

// OTP (2FA) — ported from the send-otp / verify-otp edge functions
router.post('/otp/send', dynamicOtpLimiter, validate(OtpSendSchema), authController.sendOtp);
router.post('/otp/verify', dynamicOtpLimiter, validate(OtpVerifySchema), authController.verifyOtp);

// Authenticated routes
router.get('/me', authenticate, authController.me);
router.patch('/me', authenticate, validate(UpdateProfileSchema), authController.updateProfile);
router.post('/change-password', authenticate, validate(ChangePasswordSchema), authController.changePassword);
router.post('/update-password', authenticate, validate(ChangePasswordSchema), authController.updatePassword);

// Passkey / device fingerprint (ported from the webauthn-* edge functions)
router.post('/webauthn/register', authenticate, validate(WebAuthnSchema), authController.webAuthnRegister);
router.post('/webauthn/authenticate', authenticate, validate(WebAuthnSchema), authController.webAuthnAuthenticate);

// Admin user management (ported from the list-auth-users / invite-user /
// create-phone-user / manage-user-role / approve-password-reset edge functions)
router.get('/admin/users', authenticate, adminAuthController.listAccounts);
router.post('/admin/invite', authenticate, validate(InviteUserSchema), adminAuthController.invite);
router.post('/admin/phone-user', authenticate, validate(CreatePhoneUserSchema), adminAuthController.createPhoneUser);
router.post('/admin/roles', authenticate, validate(ManageRoleSchema), adminAuthController.manageRole);
router.get('/admin/my-role', authenticate, adminAuthController.myRole);
router.post('/admin/password-reset-requests', authenticate, validate(ApprovePasswordResetSchema), adminAuthController.approvePasswordReset);
router.use('/admin', adminRolesRoutes);

export const authRoutes = router;
