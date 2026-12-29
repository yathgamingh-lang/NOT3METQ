import { z } from 'zod';

export const OFFICIAL_REPO_URL = 'https://github.com/yathgamingh-lang/NOT3METQ';
export const OFFICIAL_RELEASE_URL = 'https://github.com/yathgamingh-lang/NOT3METQ/releases/latest';
export const OFFICIAL_YOUTUBE_URL = 'https://youtube.com/@NOWEMPIREOFF';

export function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(64, 'Display name must be 64 characters or fewer.'),
});

export const submitProofSchema = z.object({
  subscribedConfirmed: z
    .union([z.literal('true'), z.literal(true)])
    .transform(() => true),
});

export const reviewSubmissionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  reviewNote: z
    .string()
    .trim()
    .max(500, 'Review note must be 500 characters or fewer.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const revokeCodeSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a policy-based reason (at least 5 characters).')
    .max(300, 'Reason must be 300 characters or fewer.'),
});

export const announcementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters.')
    .max(100, 'Title must be 100 characters or fewer.'),
  body: z
    .string()
    .trim()
    .min(4, 'Message must be at least 4 characters.')
    .max(600, 'Message must be 600 characters or fewer.'),
  tone: z.enum(['info', 'gold', 'alert']).default('info'),
  isActive: z.boolean().default(true),
});

export const releaseSettingsSchema = z.object({
  customBannerNote: z.string().trim().max(240).optional().default(''),
  showAssets: z.boolean().default(true),
  showNotesPreview: z.boolean().default(true),
  onekeyLaunchLabel: z.string().trim().max(64).optional().default(''),
  terminalLaunchLabel: z.string().trim().max(64).optional().default(''),
  ownerBio: z.string().trim().max(500).optional().default(''),
  ownerContactEmail: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default('')
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Please provide a valid optional contact email.',
    }),
});

export type ReleaseDisplaySettings = z.infer<typeof releaseSettingsSchema>;

export const DEFAULT_PORTAL_SETTINGS: ReleaseDisplaySettings = {
  customBannerNote: '',
  showAssets: true,
  showNotesPreview: true,
  onekeyLaunchLabel: '',
  terminalLaunchLabel: '',
  ownerBio: '',
  ownerContactEmail: '',
};
