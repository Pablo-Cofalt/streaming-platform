import { AVATAR_PATTERN, deviceTypes, limits, platforms } from "@streaming/domain";
import { z } from "zod";

/** Lowercased and trimmed so "Ana@Mail.com " and "ana@mail.com" are one account. */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid e-mail address." }).max(limits.email.max));

/** NIST 800-63B: length over complexity rules; long passphrases allowed. */
const password = z
  .string()
  .min(limits.password.min, `Use at least ${limits.password.min} characters.`)
  .max(limits.password.max, `Use at most ${limits.password.max} characters.`);

export const deviceSchema = z.object({
  name: z.string().trim().min(1).max(limits.deviceName.max),
  type: z.enum(deviceTypes),
  platform: z.enum(platforms),
});

const profileName = z.string().trim().min(1, "Enter a name.").max(limits.profileName.max);
const avatar = z.string().regex(AVATAR_PATTERN).nullable();

export const signUpSchema = z
  .object({
    email,
    password,
    /** Name of the first profile, so the user lands on the profile picker ready to watch. */
    name: profileName,
    device: deviceSchema,
  })
  .refine((v) => v.password.toLowerCase() !== v.email, {
    path: ["password"],
    message: "The password can't be your e-mail.",
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(limits.password.max),
  device: deviceSchema,
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(200),
});

export const createProfileSchema = z.object({
  name: profileName,
  isKids: z.boolean().default(false),
  avatar: avatar.default(null),
});

export const updateProfileSchema = z
  .object({ name: profileName, isKids: z.boolean(), avatar })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export const uuidParam = z.uuid();

export type SignUpInput = z.infer<typeof signUpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DeviceInput = z.infer<typeof deviceSchema>;
export type CreateProfileInput = z.infer<typeof createProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

// Response shapes, documented in the OpenAPI contract.
const isoDate = z.iso.datetime();
export const accountResponse = z.object({ id: z.uuid(), email: z.string(), createdAt: isoDate });
export const profileResponse = z.object({
  id: z.uuid(),
  name: z.string(),
  isKids: z.boolean(),
  avatar: z.string().nullable(),
  createdAt: isoDate,
});
export const tokensResponse = z.object({
  accessToken: z.string(),
  accessTokenExpiresIn: z.number().int(),
  refreshToken: z.string(),
});
export const authResponse = z.object({
  account: accountResponse,
  profiles: z.array(profileResponse),
  tokens: tokensResponse,
});
export const sessionResponse = z.object({
  id: z.uuid(),
  deviceName: z.string(),
  deviceType: deviceSchema.shape.type,
  platform: z.string(),
  createdAt: isoDate,
  lastUsedAt: isoDate,
  current: z.boolean(),
});
export const errorResponse = z.object({ code: z.string(), message: z.string() });
