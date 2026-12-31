import { and, count, desc, eq, isNull, gt, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { db } from './index.ts';
import {
  activationCodes,
  devicePairings,
  connectedDevices,
  announcements,
  auditLogs,
  notifications,
  portalSettings,
  proofFiles,
  proofSubmissions,
  users,
} from './schema.ts';
import { generateActivationCode } from '../lib/activation-code.ts';
import {
  DEFAULT_PORTAL_SETTINGS,
  OFFICIAL_YOUTUBE_URL,
  releaseSettingsSchema,
  type ReleaseDisplaySettings,
} from '../lib/validation.ts';


export async function getIntegrationConnectionTokens(userUid: string, provider: 'meta' | 'x' | 'google' | 'github') {
  const { integrationConnections } = await import('./schema.ts');
  const [connection] = await db.select({
    accessTokenCiphertext: integrationConnections.accessTokenCiphertext,
    refreshTokenCiphertext: integrationConnections.refreshTokenCiphertext,
    expiresAt: integrationConnections.expiresAt,
  }).from(integrationConnections).where(and(
    eq(integrationConnections.userUid, userUid),
    eq(integrationConnections.provider, provider),
  )).limit(1);
  return connection ?? null;
}

export async function updateIntegrationConnectionTokens(params: {
  userUid: string;
  provider: 'meta' | 'x' | 'google' | 'github';
  accessTokenCiphertext: string;
  refreshTokenCiphertext: string | null;
  expiresAt: Date | null;
}) {
  const { integrationConnections } = await import('./schema.ts');
  await db.update(integrationConnections).set({
    accessTokenCiphertext: params.accessTokenCiphertext,
    refreshTokenCiphertext: params.refreshTokenCiphertext,
    expiresAt: params.expiresAt,
    updatedAt: new Date(),
  }).where(and(
    eq(integrationConnections.userUid, params.userUid),
    eq(integrationConnections.provider, params.provider),
  ));
}

export async function deleteIntegrationConnection(userUid: string, provider: 'meta' | 'x' | 'google' | 'github') {
  const { integrationConnections } = await import('./schema.ts');
  const [deleted] = await db.delete(integrationConnections)
    .where(and(
      eq(integrationConnections.userUid, userUid),
      eq(integrationConnections.provider, provider),
    ))
    .returning({ id: integrationConnections.id });
  return Boolean(deleted);
}

export async function getIntegrationConnections(userUid: string) {
  const { integrationConnections } = await import('./schema.ts');
  return db.select({
    provider: integrationConnections.provider,
    accountLabel: integrationConnections.accountLabel,
    scopes: integrationConnections.scopes,
    expiresAt: integrationConnections.expiresAt,
    updatedAt: integrationConnections.updatedAt,
  }).from(integrationConnections).where(eq(integrationConnections.userUid, userUid));
}

export async function createIntegrationOAuthState(params: {
  stateHash: string;
  userUid: string;
  provider: 'meta' | 'x' | 'google' | 'github';
  codeVerifierCiphertext: string | null;
  expiresAt: Date;
}) {
  const { integrationOAuthStates } = await import('./schema.ts');
  await db.insert(integrationOAuthStates).values(params);
}

export async function consumeIntegrationOAuthState(stateHash: string, provider: 'meta' | 'x' | 'google' | 'github') {
  const { integrationOAuthStates } = await import('./schema.ts');
  const now = new Date();
  const [state] = await db.update(integrationOAuthStates)
    .set({ consumedAt: now })
    .where(and(
      eq(integrationOAuthStates.stateHash, stateHash),
      eq(integrationOAuthStates.provider, provider),
      isNull(integrationOAuthStates.consumedAt),
      gt(integrationOAuthStates.expiresAt, now),
    ))
    .returning({
      userUid: integrationOAuthStates.userUid,
      provider: integrationOAuthStates.provider,
      codeVerifierCiphertext: integrationOAuthStates.codeVerifierCiphertext,
    });
  return state ?? null;
}

export async function upsertIntegrationConnection(params: {
  userUid: string;
  provider: 'meta' | 'x' | 'google' | 'github';
  providerAccountId: string | null;
  accountLabel: string | null;
  accessTokenCiphertext: string;
  refreshTokenCiphertext: string | null;
  scopes: string;
  expiresAt: Date | null;
}) {
  const { integrationConnections } = await import('./schema.ts');
  await db.insert(integrationConnections).values(params).onConflictDoUpdate({
    target: [integrationConnections.userUid, integrationConnections.provider],
    set: {
      providerAccountId: params.providerAccountId,
      accountLabel: params.accountLabel,
      accessTokenCiphertext: params.accessTokenCiphertext,
      refreshTokenCiphertext: params.refreshTokenCiphertext,
      scopes: params.scopes,
      expiresAt: params.expiresAt,
      updatedAt: new Date(),
    },
  });
}

export type DbUser = typeof users.$inferSelect;
export type DbProofSubmission = typeof proofSubmissions.$inferSelect;
export type DbActivationCode = typeof activationCodes.$inferSelect;
export type DbAnnouncement = typeof announcements.$inferSelect;
export type DbNotification = typeof notifications.$inferSelect;

const PORTAL_SETTINGS_KEY = 'portal_display';

function wrapDbError(context: string, error: unknown): never {
  console.error(`${context}:`, error);
  throw new Error('Database request failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  promoteToAdmin: boolean;
}): Promise<DbUser> {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing[0]) {
      const updates: Partial<typeof users.$inferInsert> = {
        email: params.email || existing[0].email,
        updatedAt: new Date(),
      };
      if (params.avatarUrl && !existing[0].avatarUrl) {
        updates.avatarUrl = params.avatarUrl;
      }
      if (params.promoteToAdmin && existing[0].role !== 'admin') {
        updates.role = 'admin';
      }
      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.uid, params.uid))
        .returning();
      return updated ?? existing[0];
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName,
        avatarUrl: params.avatarUrl,
        role: params.promoteToAdmin ? 'admin' : 'member',
        membershipStatus: 'standard',
        premiumStatus: 'none',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          updatedAt: new Date(),
          ...(params.promoteToAdmin ? { role: 'admin' } : {}),
        },
      })
      .returning();

    if (!inserted) {
      throw new Error('Unable to create user record.');
    }

    await db.insert(notifications).values({
      userId: inserted.id,
      title: 'Welcome to NOT3METQ',
      message:
        'Your portal account is active. Download the latest release or submit your YouTube subscription proof to request AI Premium access.',
      category: 'info',
    });

    return inserted;
  } catch (error) {
    wrapDbError('Database user upsert failed', error);
  }
}

export async function updateUserDisplayName(userId: number, displayName: string): Promise<DbUser> {
  try {
    const [updated] = await db
      .update(users)
      .set({ displayName, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) {
      throw new Error('User not found.');
    }
    return updated;
  } catch (error) {
    wrapDbError('Failed to update display name', error);
  }
}

export async function countAdmins(): Promise<number> {
  try {
    const rows = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.role, 'admin'));
    return Number(rows[0]?.value ?? 0);
  } catch (error) {
    wrapDbError('Failed to count administrators', error);
  }
}

export async function claimInitialAdminIfNone(user: DbUser): Promise<{ claimed: boolean; user: DbUser }> {
  try {
    return await db.transaction(async (tx) => {
      const existingAdmins = await tx
        .select({ value: count() })
        .from(users)
        .where(eq(users.role, 'admin'));

      if (Number(existingAdmins[0]?.value ?? 0) > 0) {
        return { claimed: false, user };
      }

      const [promoted] = await tx
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();

      await tx.insert(auditLogs).values({
        actorUid: user.uid,
        actorEmail: user.email,
        action: 'admin.bootstrap_claimed',
        targetType: 'user',
        targetId: String(user.id),
        details: 'Initial portal owner claimed admin access before env allowlist was configured.',
      });

      return { claimed: true, user: promoted ?? user };
    });
  } catch (error) {
    wrapDbError('Failed to claim initial administrator access', error);
  }
}

export async function createProofSubmission(params: {
  userId: number;
  userUid: string;
  userEmail: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  fileSha256: string;
  fileBase64: string;
}): Promise<DbProofSubmission> {
  try {
    return await db.transaction(async (tx) => {
      const pendingRows = await tx
        .select({ id: proofSubmissions.id })
        .from(proofSubmissions)
        .where(
          and(
            eq(proofSubmissions.userId, params.userId),
            eq(proofSubmissions.status, 'pending'),
            isNull(proofSubmissions.deletedAt),
          ),
        )
        .limit(1);

      if (pendingRows.length > 0) {
        throw new Error('PENDING_EXISTS');
      }

      const approvedRows = await tx
        .select({ id: activationCodes.id })
        .from(activationCodes)
        .where(
          and(
            eq(activationCodes.userId, params.userId),
            eq(activationCodes.status, 'active'),
          ),
        )
        .limit(1);

      if (approvedRows.length > 0) {
        throw new Error('ALREADY_PREMIUM');
      }

      const [submission] = await tx
        .insert(proofSubmissions)
        .values({
          userId: params.userId,
          channelUrl: OFFICIAL_YOUTUBE_URL,
          subscribedConfirmed: true,
          status: 'pending',
          originalFilename: params.originalFilename,
          mimeType: params.mimeType,
          fileSizeBytes: params.fileSizeBytes,
          fileSha256: params.fileSha256,
          hasFile: true,
        })
        .returning();

      if (!submission) {
        throw new Error('Could not create proof submission.');
      }

      await tx.insert(proofFiles).values({
        submissionId: submission.id,
        dataBase64: params.fileBase64,
        mimeType: params.mimeType,
        fileSizeBytes: params.fileSizeBytes,
      });

      await tx
        .update(users)
        .set({ premiumStatus: 'pending', updatedAt: new Date() })
        .where(eq(users.id, params.userId));

      await tx.insert(notifications).values({
        userId: params.userId,
        title: 'Proof Submitted for Review',
        message:
          'Your YouTube subscription screenshot has been securely submitted. Our team will review it manually. Premium activation is not automatic.',
        category: 'info',
      });

      await tx.insert(auditLogs).values({
        actorUid: params.userUid,
        actorEmail: params.userEmail,
        action: 'proof.submitted',
        targetType: 'proof_submission',
        targetId: String(submission.id),
        details: `Submitted ${params.mimeType} (${params.fileSizeBytes} bytes)`,
      });

      return submission;
    });
  } catch (error) {
    if (error instanceof Error && (error.message === 'PENDING_EXISTS' || error.message === 'ALREADY_PREMIUM')) {
      throw error;
    }
    wrapDbError('Failed to save proof submission', error);
  }
}

export async function getUserPremiumState(userId: number) {
  try {
    const submissions = await db
      .select({
        id: proofSubmissions.id,
        channelUrl: proofSubmissions.channelUrl,
        subscribedConfirmed: proofSubmissions.subscribedConfirmed,
        status: proofSubmissions.status,
        originalFilename: proofSubmissions.originalFilename,
        mimeType: proofSubmissions.mimeType,
        fileSizeBytes: proofSubmissions.fileSizeBytes,
        hasFile: proofSubmissions.hasFile,
        reviewNote: proofSubmissions.reviewNote,
        reviewedAt: proofSubmissions.reviewedAt,
        deletedAt: proofSubmissions.deletedAt,
        createdAt: proofSubmissions.createdAt,
      })
      .from(proofSubmissions)
      .where(eq(proofSubmissions.userId, userId))
      .orderBy(desc(proofSubmissions.createdAt))
      .limit(10);

    const activeCodes = await db
      .select({
        id: activationCodes.id,
        submissionId: activationCodes.submissionId,
        codeValue: activationCodes.codeValue,
        codeMasked: activationCodes.codeMasked,
        status: activationCodes.status,
        revokedReason: activationCodes.revokedReason,
        revokedAt: activationCodes.revokedAt,
        createdAt: activationCodes.createdAt,
      })
      .from(activationCodes)
      .where(eq(activationCodes.userId, userId))
      .orderBy(desc(activationCodes.createdAt))
      .limit(5);

    const latestSubmission = submissions[0] ?? null;
    const activeCode = activeCodes.find((c) => c.status === 'active') ?? null;
    const latestCode = activeCodes[0] ?? null;

    return {
      latestSubmission,
      submissions,
      activationCode: activeCode
        ? {
            id: activeCode.id,
            codeValue: activeCode.codeValue,
            codeMasked: activeCode.codeMasked,
            status: activeCode.status,
            createdAt: activeCode.createdAt,
          }
        : latestCode
          ? {
              id: latestCode.id,
              codeValue: null,
              codeMasked: latestCode.codeMasked,
              status: latestCode.status,
              revokedReason: latestCode.revokedReason,
              revokedAt: latestCode.revokedAt,
              createdAt: latestCode.createdAt,
            }
          : null,
    };
  } catch (error) {
    wrapDbError('Failed to load Premium status', error);
  }
}

export async function getPrivateProofFileForUser(params: {
  submissionId: number;
  requesterUserId: number;
  isAdmin: boolean;
}) {
  try {
    const rows = await db
      .select({
        submissionId: proofSubmissions.id,
        ownerUserId: proofSubmissions.userId,
        hasFile: proofSubmissions.hasFile,
        originalFilename: proofSubmissions.originalFilename,
        mimeType: proofFiles.mimeType,
        dataBase64: proofFiles.dataBase64,
        fileSizeBytes: proofFiles.fileSizeBytes,
      })
      .from(proofSubmissions)
      .innerJoin(proofFiles, eq(proofFiles.submissionId, proofSubmissions.id))
      .where(eq(proofSubmissions.id, params.submissionId))
      .limit(1);

    const record = rows[0];
    if (!record || !record.hasFile) {
      return { found: false as const, forbidden: false as const };
    }
    if (!params.isAdmin && record.ownerUserId !== params.requesterUserId) {
      return { found: true as const, forbidden: true as const };
    }
    return { found: true as const, forbidden: false as const, file: record };
  } catch (error) {
    wrapDbError('Failed to retrieve private proof file', error);
  }
}

export async function deleteUserProofFile(params: {
  submissionId: number;
  actor: DbUser;
  isAdmin: boolean;
}) {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(proofSubmissions)
        .where(eq(proofSubmissions.id, params.submissionId))
        .limit(1);

      const submission = existingRows[0];
      if (!submission) {
        return { found: false as const, forbidden: false as const };
      }
      if (!params.isAdmin && submission.userId !== params.actor.id) {
        return { found: true as const, forbidden: true as const };
      }

      await tx.delete(proofFiles).where(eq(proofFiles.submissionId, submission.id));

      const now = new Date();
      await tx
        .update(proofSubmissions)
        .set({
          hasFile: false,
          deletedAt: now,
          updatedAt: now,
        })
        .where(eq(proofSubmissions.id, submission.id));

      if (submission.status === 'pending') {
        await tx
          .update(users)
          .set({ premiumStatus: 'none', updatedAt: now })
          .where(eq(users.id, submission.userId));
      }

      await tx.insert(auditLogs).values({
        actorUid: params.actor.uid,
        actorEmail: params.actor.email,
        action: 'proof.file_deleted',
        targetType: 'proof_submission',
        targetId: String(submission.id),
        details: params.isAdmin
          ? 'Administrator deleted stored proof screenshot.'
          : 'Owner deleted uploaded proof screenshot.',
      });

      return { found: true as const, forbidden: false as const };
    });
  } catch (error) {
    wrapDbError('Failed to delete proof screenshot', error);
  }
}

export async function reviewProofSubmissionTransaction(params: {
  submissionId: number;
  decision: 'approve' | 'reject';
  reviewNote: string | null;
  adminUser: DbUser;
}) {
  try {
    return await db.transaction(async (tx) => {
      const subRows = await tx
        .select({
          submission: proofSubmissions,
          ownerUid: users.uid,
          ownerEmail: users.email,
        })
        .from(proofSubmissions)
        .innerJoin(users, eq(proofSubmissions.userId, users.id))
        .where(eq(proofSubmissions.id, params.submissionId))
        .limit(1);

      const entry = subRows[0];
      if (!entry) {
        return { status: 'not_found' as const };
      }

      const { submission, ownerUid } = entry;
      const now = new Date();

      if (params.decision === 'approve') {
        if (submission.status === 'approved') {
          const existingCode = await tx
            .select({
              id: activationCodes.id,
              codeMasked: activationCodes.codeMasked,
              status: activationCodes.status,
              createdAt: activationCodes.createdAt,
            })
            .from(activationCodes)
            .where(eq(activationCodes.submissionId, submission.id))
            .limit(1);

          return {
            status: 'already_approved' as const,
            code: existingCode[0] ?? null,
          };
        }

        const existingCodeForSubmission = await tx
          .select({ id: activationCodes.id })
          .from(activationCodes)
          .where(eq(activationCodes.submissionId, submission.id))
          .limit(1);

        if (existingCodeForSubmission.length > 0) {
          return { status: 'duplicate_code' as const };
        }

        const generated = generateActivationCode(submission.id, ownerUid);

        await tx
          .update(proofSubmissions)
          .set({
            status: 'approved',
            reviewNote: params.reviewNote,
            reviewedByUid: params.adminUser.uid,
            reviewedAt: now,
            updatedAt: now,
          })
          .where(eq(proofSubmissions.id, submission.id));

        const [codeRow] = await tx
          .insert(activationCodes)
          .values({
            userId: submission.userId,
            submissionId: submission.id,
            codeValue: generated.codeValue,
            codeMasked: generated.codeMasked,
            codeHash: generated.codeHash,
            status: 'active',
            issuedByUid: params.adminUser.uid,
          })
          .returning({
            id: activationCodes.id,
            codeMasked: activationCodes.codeMasked,
            status: activationCodes.status,
            createdAt: activationCodes.createdAt,
          });

        await tx
          .update(users)
          .set({
            membershipStatus: 'premium',
            premiumStatus: 'approved',
            updatedAt: now,
          })
          .where(eq(users.id, submission.userId));

        await tx.insert(notifications).values({
          userId: submission.userId,
          title: 'AI Premium Approved',
          message: params.reviewNote
            ? `Your verification was approved. Your unique activation code is ready in the AI Premium panel. Note: ${params.reviewNote}`
            : 'Your verification was approved. Your unique activation code is ready in the AI Premium panel.',
          category: 'success',
        });

        await tx.insert(auditLogs).values({
          actorUid: params.adminUser.uid,
          actorEmail: params.adminUser.email,
          action: 'proof.approved',
          targetType: 'proof_submission',
          targetId: String(submission.id),
          details: `Issued activation code ${generated.codeMasked}`,
        });

        return { status: 'approved' as const, code: codeRow ?? null };
      }

      // Reject branch
      if (submission.status === 'approved') {
        return { status: 'cannot_reject_approved' as const };
      }

      await tx
        .update(proofSubmissions)
        .set({
          status: 'rejected',
          reviewNote: params.reviewNote,
          reviewedByUid: params.adminUser.uid,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(proofSubmissions.id, submission.id));

      await tx
        .update(users)
        .set({
          premiumStatus: 'rejected',
          updatedAt: now,
        })
        .where(eq(users.id, submission.userId));

      await tx.insert(notifications).values({
        userId: submission.userId,
        title: 'Verification Not Approved',
        message: params.reviewNote
          ? `Your submission was not approved: ${params.reviewNote}. You may submit updated proof at any time.`
          : 'Your submission was not approved. You may review the policy and submit updated proof at any time.',
        category: 'warning',
      });

      await tx.insert(auditLogs).values({
        actorUid: params.adminUser.uid,
        actorEmail: params.adminUser.email,
        action: 'proof.rejected',
        targetType: 'proof_submission',
        targetId: String(submission.id),
        details: params.reviewNote ?? 'Rejected without note.',
      });

      return { status: 'rejected' as const };
    });
  } catch (error) {
    wrapDbError('Failed to review proof submission', error);
  }
}

export async function revokeActivationCodeTransaction(params: {
  codeId: number;
  reason: string;
  adminUser: DbUser;
}) {
  try {
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(activationCodes)
        .where(eq(activationCodes.id, params.codeId))
        .limit(1);

      const codeRow = rows[0];
      if (!codeRow) {
        return { found: false as const, alreadyRevoked: false as const };
      }
      if (codeRow.status === 'revoked') {
        return { found: true as const, alreadyRevoked: true as const };
      }

      const now = new Date();
      await tx
        .update(activationCodes)
        .set({
          status: 'revoked',
          revokedReason: params.reason,
          revokedByUid: params.adminUser.uid,
          revokedAt: now,
        })
        .where(eq(activationCodes.id, codeRow.id));

      await tx
        .update(users)
        .set({
          membershipStatus: 'standard',
          premiumStatus: 'none',
          updatedAt: now,
        })
        .where(eq(users.id, codeRow.userId));

      await tx.insert(notifications).values({
        userId: codeRow.userId,
        title: 'Activation Code Revoked',
        message: `Your Premium activation code (${codeRow.codeMasked}) was revoked under our published policy. Reason: ${params.reason}`,
        category: 'warning',
      });

      await tx.insert(auditLogs).values({
        actorUid: params.adminUser.uid,
        actorEmail: params.adminUser.email,
        action: 'code.revoked',
        targetType: 'activation_code',
        targetId: String(codeRow.id),
        details: `${codeRow.codeMasked} — ${params.reason}`,
      });

      return { found: true as const, alreadyRevoked: false as const };
    });
  } catch (error) {
    wrapDbError('Failed to revoke activation code', error);
  }
}

export async function getNotificationsForUser(userId: number) {
  try {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(25);
  } catch (error) {
    wrapDbError('Failed to fetch notifications', error);
  }
}

export async function markAllNotificationsRead(userId: number) {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  } catch (error) {
    wrapDbError('Failed to mark notifications read', error);
  }
}

export async function getActiveAnnouncements() {
  try {
    return await db
      .select({
        id: announcements.id,
        title: announcements.title,
        body: announcements.body,
        tone: announcements.tone,
        createdAt: announcements.createdAt,
        updatedAt: announcements.updatedAt,
      })
      .from(announcements)
      .where(eq(announcements.isActive, true))
      .orderBy(desc(announcements.updatedAt))
      .limit(5);
  } catch (error) {
    wrapDbError('Failed to load announcements', error);
  }
}

export async function getAllAnnouncementsAdmin() {
  try {
    return await db
      .select()
      .from(announcements)
      .orderBy(desc(announcements.updatedAt))
      .limit(30);
  } catch (error) {
    wrapDbError('Failed to load admin announcements', error);
  }
}

export async function createAnnouncementAdmin(params: {
  title: string;
  body: string;
  tone: 'info' | 'gold' | 'alert';
  isActive: boolean;
  adminUser: DbUser;
}) {
  try {
    const [created] = await db
      .insert(announcements)
      .values({
        title: params.title,
        body: params.body,
        tone: params.tone,
        isActive: params.isActive,
        createdByUid: params.adminUser.uid,
      })
      .returning();

    await db.insert(auditLogs).values({
      actorUid: params.adminUser.uid,
      actorEmail: params.adminUser.email,
      action: 'announcement.created',
      targetType: 'announcement',
      targetId: String(created?.id ?? ''),
      details: params.title,
    });

    return created;
  } catch (error) {
    wrapDbError('Failed to create announcement', error);
  }
}

export async function updateAnnouncementStatusAdmin(params: {
  id: number;
  isActive: boolean;
  adminUser: DbUser;
}) {
  try {
    const [updated] = await db
      .update(announcements)
      .set({ isActive: params.isActive, updatedAt: new Date() })
      .where(eq(announcements.id, params.id))
      .returning();

    if (updated) {
      await db.insert(auditLogs).values({
        actorUid: params.adminUser.uid,
        actorEmail: params.adminUser.email,
        action: params.isActive ? 'announcement.enabled' : 'announcement.disabled',
        targetType: 'announcement',
        targetId: String(params.id),
        details: updated.title,
      });
    }
    return updated ?? null;
  } catch (error) {
    wrapDbError('Failed to update announcement', error);
  }
}

export async function deleteAnnouncementAdmin(id: number, adminUser: DbUser) {
  try {
    const [deleted] = await db
      .delete(announcements)
      .where(eq(announcements.id, id))
      .returning();
    if (deleted) {
      await db.insert(auditLogs).values({
        actorUid: adminUser.uid,
        actorEmail: adminUser.email,
        action: 'announcement.deleted',
        targetType: 'announcement',
        targetId: String(id),
        details: deleted.title,
      });
    }
    return Boolean(deleted);
  } catch (error) {
    wrapDbError('Failed to delete announcement', error);
  }
}

export async function getPortalSettings(): Promise<ReleaseDisplaySettings> {
  try {
    const rows = await db
      .select()
      .from(portalSettings)
      .where(eq(portalSettings.key, PORTAL_SETTINGS_KEY))
      .limit(1);

    const rawJson = rows[0]?.valueJson;
    if (!rawJson) return DEFAULT_PORTAL_SETTINGS;

    const parsed = JSON.parse(rawJson) as unknown;
    const validated = releaseSettingsSchema.safeParse(parsed);
    return validated.success ? validated.data : DEFAULT_PORTAL_SETTINGS;
  } catch (error) {
    console.error('Failed to read portal settings, returning defaults:', error);
    return DEFAULT_PORTAL_SETTINGS;
  }
}

export async function savePortalSettings(
  settings: ReleaseDisplaySettings,
  adminUser: DbUser,
): Promise<ReleaseDisplaySettings> {
  try {
    const serialized = JSON.stringify(settings);
    await db
      .insert(portalSettings)
      .values({
        key: PORTAL_SETTINGS_KEY,
        valueJson: serialized,
        updatedByUid: adminUser.uid,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: portalSettings.key,
        set: {
          valueJson: serialized,
          updatedByUid: adminUser.uid,
          updatedAt: new Date(),
        },
      });

    await db.insert(auditLogs).values({
      actorUid: adminUser.uid,
      actorEmail: adminUser.email,
      action: 'settings.updated',
      targetType: 'portal_settings',
      targetId: PORTAL_SETTINGS_KEY,
      details: 'Updated release and portal display configuration.',
    });

    return settings;
  } catch (error) {
    wrapDbError('Failed to save portal settings', error);
  }
}

export async function getAdminOverviewData() {
  try {
    const [
      userList,
      submissionRows,
      codeRows,
      announcementRows,
      activityRows,
      totalUsersRow,
      pendingSubsRow,
      activeCodesRow,
      premiumUsersRow,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          uid: users.uid,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          membershipStatus: users.membershipStatus,
          premiumStatus: users.premiumStatus,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(100),
      db
        .select({
          id: proofSubmissions.id,
          userId: proofSubmissions.userId,
          userEmail: users.email,
          userDisplayName: users.displayName,
          status: proofSubmissions.status,
          originalFilename: proofSubmissions.originalFilename,
          mimeType: proofSubmissions.mimeType,
          fileSizeBytes: proofSubmissions.fileSizeBytes,
          hasFile: proofSubmissions.hasFile,
          reviewNote: proofSubmissions.reviewNote,
          reviewedAt: proofSubmissions.reviewedAt,
          deletedAt: proofSubmissions.deletedAt,
          createdAt: proofSubmissions.createdAt,
        })
        .from(proofSubmissions)
        .innerJoin(users, eq(proofSubmissions.userId, users.id))
        .orderBy(desc(proofSubmissions.createdAt))
        .limit(100),
      db
        .select({
          id: activationCodes.id,
          submissionId: activationCodes.submissionId,
          userId: activationCodes.userId,
          userEmail: users.email,
          userDisplayName: users.displayName,
          codeMasked: activationCodes.codeMasked,
          status: activationCodes.status,
          revokedReason: activationCodes.revokedReason,
          revokedAt: activationCodes.revokedAt,
          createdAt: activationCodes.createdAt,
        })
        .from(activationCodes)
        .innerJoin(users, eq(activationCodes.userId, users.id))
        .orderBy(desc(activationCodes.createdAt))
        .limit(100),
      getAllAnnouncementsAdmin(),
      db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(50),
      db.select({ value: count() }).from(users),
      db
        .select({ value: count() })
        .from(proofSubmissions)
        .where(and(eq(proofSubmissions.status, 'pending'), isNull(proofSubmissions.deletedAt))),
      db
        .select({ value: count() })
        .from(activationCodes)
        .where(eq(activationCodes.status, 'active')),
      db
        .select({ value: count() })
        .from(users)
        .where(eq(users.membershipStatus, 'premium')),
    ]);

    return {
      stats: {
        totalUsers: Number(totalUsersRow[0]?.value ?? 0),
        pendingSubmissions: Number(pendingSubsRow[0]?.value ?? 0),
        activeCodes: Number(activeCodesRow[0]?.value ?? 0),
        premiumMembers: Number(premiumUsersRow[0]?.value ?? 0),
      },
      users: userList,
      submissions: submissionRows,
      codes: codeRows,
      announcements: announcementRows,
      activity: activityRows,
    };
  } catch (error) {
    wrapDbError('Failed to fetch admin overview', error);
  }
}


const hashPairingValue = (value: string) => createHash('sha256').update(value).digest('hex');

async function ensureDevicePairingTable() {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS device_pairings (
    id SERIAL PRIMARY KEY,
    code_hash TEXT NOT NULL UNIQUE,
    poll_secret_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    approved_uid TEXT,
    expires_at TIMESTAMP NOT NULL,
    consumed_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_device_pairings_status_expiry ON device_pairings (status, expires_at)`);
}

export async function checkDevicePairingStorage() {
  await ensureDevicePairingTable();
  await db.select({ id: devicePairings.id }).from(devicePairings).limit(1);
  return true;
}

export async function createDevicePairing() {
  await ensureDevicePairingTable();
  const code = 'NOT3-' + randomBytes(6).toString('hex').toUpperCase();
  const pollSecret = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  try {
    await db.insert(devicePairings).values({
      codeHash: hashPairingValue(code),
      pollSecretHash: hashPairingValue(pollSecret),
      expiresAt,
    });
    return { code, pollSecret, expiresAt };
  } catch (error) {
    wrapDbError('Failed to create device pairing', error);
  }
}

export async function approveDevicePairing(code: string, uid: string) {
  try {
    await ensureDevicePairingTable();
    const [updated] = await db
      .update(devicePairings)
      .set({ status: 'approved', approvedUid: uid })
      .where(and(
        eq(devicePairings.codeHash, hashPairingValue(code)),
        eq(devicePairings.status, 'pending'),
        gt(devicePairings.expiresAt, new Date()),
        isNull(devicePairings.consumedAt),
      ))
      .returning({ id: devicePairings.id });
    return Boolean(updated);
  } catch (error) {
    wrapDbError('Failed to approve device pairing', error);
  }
}

export async function pollDevicePairing(code: string, pollSecret: string) {
  try {
    await ensureDevicePairingTable();
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: devicePairings.id,
          status: devicePairings.status,
          approvedUid: devicePairings.approvedUid,
          expiresAt: devicePairings.expiresAt,
          consumedAt: devicePairings.consumedAt,
        })
        .from(devicePairings)
        .where(and(
          eq(devicePairings.codeHash, hashPairingValue(code)),
          eq(devicePairings.pollSecretHash, hashPairingValue(pollSecret)),
        ))
        .limit(1);
      const pairing = rows[0];
      if (!pairing || pairing.expiresAt.getTime() <= Date.now() || pairing.consumedAt) {
        return { status: 'expired' as const };
      }
      if (pairing.status !== 'approved' || !pairing.approvedUid) {
        return { status: 'pending' as const };
      }

      const owner = await tx.select({ id: users.id })
        .from(users)
        .where(eq(users.uid, pairing.approvedUid))
        .limit(1);
      if (!owner[0]) throw new Error('Paired account was not found.');

      await tx.execute(sql`CREATE TABLE IF NOT EXISTS connected_devices (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        device_name TEXT NOT NULL,
        platform TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
        revoked_at TIMESTAMP
      )`);
      await tx.execute(sql`CREATE INDEX IF NOT EXISTS idx_connected_devices_user_id ON connected_devices (user_id)`);

      const deviceToken = randomBytes(32).toString('base64url');
      await tx.insert(connectedDevices).values({
        userId: owner[0].id,
        deviceName: 'NOT3METQ Terminal',
        platform: 'CLI',
        tokenHash: hashPairingValue(deviceToken),
      });

      const [consumed] = await tx.update(devicePairings)
        .set({ consumedAt: new Date(), status: 'consumed' })
        .where(and(
          eq(devicePairings.id, pairing.id),
          eq(devicePairings.status, 'approved'),
          isNull(devicePairings.consumedAt),
          gt(devicePairings.expiresAt, new Date()),
        ))
        .returning({ id: devicePairings.id });
      if (!consumed) throw new Error('Pairing approval was already consumed or expired.');

      return { status: 'approved' as const, uid: pairing.approvedUid, deviceToken };
    });
  } catch (error) {
    wrapDbError('Failed to poll device pairing', error);
  }
}

export async function listConnectedDevices(userId: number) {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS connected_devices (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      device_name TEXT NOT NULL,
      platform TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
      revoked_at TIMESTAMP
    )`);
    return await db.select({ id: connectedDevices.id, deviceName: connectedDevices.deviceName, platform: connectedDevices.platform, createdAt: connectedDevices.createdAt, lastSeenAt: connectedDevices.lastSeenAt, revokedAt: connectedDevices.revokedAt })
      .from(connectedDevices).where(eq(connectedDevices.userId, userId)).orderBy(desc(connectedDevices.createdAt));
  } catch (error) { wrapDbError('Failed to list connected devices', error); }
}

export async function revokeConnectedDevice(userId: number, deviceId: number) {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS connected_devices (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, device_name TEXT NOT NULL, platform TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMP NOT NULL DEFAULT NOW(), last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(), revoked_at TIMESTAMP)`);
    const [updated] = await db.update(connectedDevices).set({ revokedAt: new Date() })
      .where(and(eq(connectedDevices.id, deviceId), eq(connectedDevices.userId, userId), isNull(connectedDevices.revokedAt)))
      .returning({ id: connectedDevices.id });
    return Boolean(updated);
  } catch (error) { wrapDbError('Failed to revoke connected device', error); }
}

export async function validateConnectedDeviceToken(token: string) {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS connected_devices (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, device_name TEXT NOT NULL, platform TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMP NOT NULL DEFAULT NOW(), last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(), revoked_at TIMESTAMP)`);
    const [device] = await db.update(connectedDevices).set({ lastSeenAt: new Date() })
      .where(and(eq(connectedDevices.tokenHash, hashPairingValue(token)), isNull(connectedDevices.revokedAt)))
      .returning({ id: connectedDevices.id, userId: connectedDevices.userId });
    return device ?? null;
  } catch (error) { wrapDbError('Failed to validate connected device', error); }
}

export async function revokeConnectedDeviceToken(token: string) {
  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS connected_devices (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, device_name TEXT NOT NULL, platform TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMP NOT NULL DEFAULT NOW(), last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(), revoked_at TIMESTAMP)`);
    const [updated] = await db.update(connectedDevices).set({ revokedAt: new Date() })
      .where(and(eq(connectedDevices.tokenHash, hashPairingValue(token)), isNull(connectedDevices.revokedAt)))
      .returning({ id: connectedDevices.id });
    return Boolean(updated);
  } catch (error) { wrapDbError('Failed to revoke connected device credential', error); }
}
