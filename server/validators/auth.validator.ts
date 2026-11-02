import { z } from 'zod';

const loginIdentifier = z.string().trim().min(1, 'Email or phone number is required').refine(
  (value) => z.string().email().safeParse(value).success || (value.replace(/\D/g, '').length >= 6 && /^[\d\s+\-().]+$/.test(value)),
  'Enter a valid email address or phone number',
);

export const LoginSchema = z.object({
  // Kept as `email` for existing clients; this accepts either an email or phone number.
  email: loginIdentifier,
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type LoginDTO = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export type ForgotPasswordDTO = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export type ResetPasswordDTO = z.infer<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export type ChangePasswordDTO = z.infer<typeof ChangePasswordSchema>;

export const RefreshSessionSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type RefreshSessionDTO = z.infer<typeof RefreshSessionSchema>;

export const LogoutSchema = z.object({
  refreshToken: z.string().optional(),
});

export const OtpSendSchema = z.object({
  identifier: z.string().min(1, 'Email or phone number is required'),
});

export type OtpSendDTO = z.infer<typeof OtpSendSchema>;

export const OtpVerifySchema = z.object({
  identifier: z.string().min(1, 'Email or phone number is required'),
  otp: z.string().min(1, 'OTP code is required'),
});

export type OtpVerifyDTO = z.infer<typeof OtpVerifySchema>;

export const WebAuthnSchema = z.object({
  step: z.enum(['options', 'verify']),
  rpID: z.string().min(1, 'Missing rpID'),
  origin: z.string().optional(),
  response: z.any().optional(),
  deviceLabel: z.string().optional(),
});

export const UpdateProfileSchema = z.object({
  metadata: z.record(z.string(), z.unknown()),
});

export const PasswordResetRequestSchema = z.object({
  identifier: z.string().min(1, 'Phone number or email is required'),
  companyHp: z.string().optional(),
  honeypot: z.string().optional(),
  website: z.string().optional(),
});

export const PasswordResetStatusSchema = z.object({
  requestId: z.string().min(1),
});

export const ApprovePasswordResetSchema = z.object({
  requestId: z.string().min(1),
  action: z.enum(['approve', 'reject']),
  note: z.string().optional(),
  redirectTo: z.string().optional(),
});

export const InviteUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  displayName: z.string().nullable().optional(),
  roleId: z.union([z.string(), z.number()]).nullable().optional(),
  redirectTo: z.string().optional(),
});

export const CreatePhoneUserSchema = z.object({
  employeeId: z.string().optional(),
  phone: z.string().min(1, 'Phone number is required'),
  password: z.string().optional(),
  displayName: z.string().optional(),
  roleId: z.union([z.string(), z.number()]).nullable().optional(),
  sendInvite: z.boolean().optional(),
  redirectTo: z.string().optional(),
});

export const ManageRoleSchema = z.object({
  action: z.enum(['list_deleted_users', 'update_role', 'delete_assignment', 'restore_assignment', 'delete_user_forever']),
  assignmentId: z.union([z.string(), z.number()]).nullable().optional(),
  roleId: z.union([z.string(), z.number()]).nullable().optional(),
  email: z.string().nullable().optional(),
  displayName: z.string().nullable().optional(),
});

export type InviteUserDTO           = z.infer<typeof InviteUserSchema>;
export type CreatePhoneUserDTO      = z.infer<typeof CreatePhoneUserSchema>;
export type ManageRoleDTO           = z.infer<typeof ManageRoleSchema>;
export type ApprovePasswordResetDTO = z.infer<typeof ApprovePasswordResetSchema>;
