import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { adminAuthController } from '../controllers/admin-auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireUser } from '../middleware/guards/require-user.middleware.js';
import { validateBody } from '../middleware/validation/validate.middleware.js';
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

// ── Group 1: Public ───────────────────────────────────────────────────────────
// No authentication required. Rate limiters protect against brute-force.

const publicRouter = Router();

publicRouter.post('/login',
  authLoginLimiter,
  validateBody(LoginSchema),
  authController.login,
);

publicRouter.post('/refresh',
  validateBody(RefreshSessionSchema),
  authController.refresh,
);

publicRouter.post('/logout',
  authController.logout,
);

publicRouter.post('/forgot-password',
  dynamicPasswordResetLimiter,
  validateBody(ForgotPasswordSchema),
  authController.forgotPassword,
);

publicRouter.post('/reset-password',
  dynamicPasswordResetLimiter,
  validateBody(ResetPasswordSchema),
  authController.resetPassword,
);

publicRouter.post('/password-reset/request',
  dynamicPasswordResetLimiter,
  validateBody(PasswordResetRequestSchema),
  authController.requestPasswordReset,
);

publicRouter.get('/password-reset/status/:requestId',
  authController.passwordResetStatus,
);

publicRouter.get('/reset-password/preview/:token',
  dynamicPasswordResetLimiter,
  authController.previewResetToken,
);

publicRouter.post('/otp/send',
  dynamicOtpLimiter,
  validateBody(OtpSendSchema),
  authController.sendOtp,
);

publicRouter.post('/otp/verify',
  dynamicOtpLimiter,
  validateBody(OtpVerifySchema),
  authController.verifyOtp,
);

// ── Group 2: Authenticated ────────────────────────────────────────────────────
// authenticate → requireUser applied to the whole group.

const authRouter = Router();
authRouter.use(authenticate, requireUser);

authRouter.get('/me',
  authController.me,
);

authRouter.patch('/me',
  validateBody(UpdateProfileSchema),
  authController.updateProfile,
);

authRouter.post('/change-password',
  validateBody(ChangePasswordSchema),
  authController.changePassword,
);

authRouter.post('/update-password',
  validateBody(ChangePasswordSchema),
  authController.updatePassword,
);

authRouter.post('/webauthn/register',
  validateBody(WebAuthnSchema),
  authController.webAuthnRegister,
);

authRouter.post('/webauthn/authenticate',
  validateBody(WebAuthnSchema),
  authController.webAuthnAuthenticate,
);

// ── Group 3: Admin ────────────────────────────────────────────────────────────
// authenticate → requireUser applied to the whole group.
// Role enforcement (assertUserManager) is handled inside each service method.

const adminRouter = Router();
adminRouter.use(authenticate, requireUser);

adminRouter.get('/users',
  adminAuthController.listAccounts,
);

adminRouter.post('/invite',
  validateBody(InviteUserSchema),
  adminAuthController.invite,
);

adminRouter.post('/phone-user',
  validateBody(CreatePhoneUserSchema),
  adminAuthController.createPhoneUser,
);

adminRouter.post('/roles',
  validateBody(ManageRoleSchema),
  adminAuthController.manageRole,
);

adminRouter.get('/my-role',
  adminAuthController.myRole,
);

adminRouter.post('/password-reset-requests',
  validateBody(ApprovePasswordResetSchema),
  adminAuthController.approvePasswordReset,
);

// ── Merge ─────────────────────────────────────────────────────────────────────

const router = Router();
router.use('/',      publicRouter);
router.use('/',      authRouter);
router.use('/admin', adminRouter);

export const authRoutes = router;
