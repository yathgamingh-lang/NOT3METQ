import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    displayName: text('display_name').notNull(),
    role: text('role').notNull().default('member'), // 'member' | 'admin'
    membershipStatus: text('membership_status').notNull().default('standard'), // 'standard' | 'premium' | 'suspended'
    premiumStatus: text('premium_status').notNull().default('none'), // 'none' | 'pending' | 'approved' | 'rejected'
    avatarUrl: text('avatar_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_users_email').on(table.email)],
);

export const proofSubmissions = pgTable(
  'proof_submissions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    channelUrl: text('channel_url').notNull(),
    subscribedConfirmed: boolean('subscribed_confirmed').notNull().default(true),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    originalFilename: text('original_filename').notNull(),
    mimeType: text('mime_type').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    fileSha256: text('file_sha256').notNull(),
    hasFile: boolean('has_file').notNull().default(true),
    reviewNote: text('review_note'),
    reviewedByUid: text('reviewed_by_uid'),
    reviewedAt: timestamp('reviewed_at'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_proof_submissions_user_id').on(table.userId),
    index('idx_proof_submissions_status').on(table.status),
  ],
);

export const proofFiles = pgTable('proof_files', {
  id: serial('id').primaryKey(),
  submissionId: integer('submission_id')
    .references(() => proofSubmissions.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  dataBase64: text('data_base64').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const activationCodes = pgTable(
  'activation_codes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    submissionId: integer('submission_id')
      .references(() => proofSubmissions.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    codeValue: text('code_value').notNull(),
    codeMasked: text('code_masked').notNull(),
    codeHash: text('code_hash').notNull().unique(),
    status: text('status').notNull().default('active'), // 'active' | 'revoked'
    issuedByUid: text('issued_by_uid').notNull(),
    revokedReason: text('revoked_reason'),
    revokedByUid: text('revoked_by_uid'),
    revokedAt: timestamp('revoked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_activation_codes_user_id').on(table.userId)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    category: text('category').notNull().default('info'), // 'info' | 'success' | 'warning' | 'error'
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_notifications_user_id').on(table.userId)],
);

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  tone: text('tone').notNull().default('info'), // 'info' | 'gold' | 'alert'
  isActive: boolean('is_active').notNull().default(true),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const portalSettings = pgTable('portal_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  valueJson: text('value_json').notNull(),
  updatedByUid: text('updated_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUid: text('actor_uid').notNull(),
    actorEmail: text('actor_email').notNull(),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id'),
    details: text('details'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_audit_logs_created_at').on(table.createdAt)],
);


export const devicePairings = pgTable(
  'device_pairings',
  {
    id: serial('id').primaryKey(),
    codeHash: text('code_hash').notNull().unique(),
    pollSecretHash: text('poll_secret_hash').notNull(),
    status: text('status').notNull().default('pending'),
    approvedUid: text('approved_uid'),
    expiresAt: timestamp('expires_at').notNull(),
    consumedAt: timestamp('consumed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_device_pairings_status_expiry').on(table.status, table.expiresAt),
  ],
);

export const connectedDevices = pgTable(
  'connected_devices',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    deviceName: text('device_name').notNull(),
    platform: text('platform').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
    revokedAt: timestamp('revoked_at'),
  },
  (table) => [index('idx_connected_devices_user_id').on(table.userId)],
);



export const developerApiKeys = pgTable(
  'developer_api_keys',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull().references(() => users.uid, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    keyPrefix: text('key_prefix').notNull(),
    keyHash: text('key_hash').notNull().unique(),
    scopes: text('scopes').notNull(),
    status: text('status').notNull().default('active'),
    lastUsedAt: timestamp('last_used_at'),
    windowStartedAt: timestamp('window_started_at'),
    requestCount: integer('request_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    revokedAt: timestamp('revoked_at'),
  },
  (table) => [index('idx_developer_api_keys_user').on(table.userUid), index('idx_developer_api_keys_status').on(table.status)],
);

export const integrationConnections = pgTable(
  'integration_connections',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid').notNull().references(() => users.uid, { onDelete: 'cascade' }),
    provider: text('provider').notNull(), // 'meta' | 'x' | 'google'
    providerAccountId: text('provider_account_id'),
    accountLabel: text('account_label'),
    accessTokenCiphertext: text('access_token_ciphertext').notNull(),
    refreshTokenCiphertext: text('refresh_token_ciphertext'),
    scopes: text('scopes').notNull().default(''),
    expiresAt: timestamp('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_integration_connections_user_provider').on(table.userUid, table.provider),
  ],
);

export const integrationOAuthStates = pgTable(
  'integration_oauth_states',
  {
    id: serial('id').primaryKey(),
    stateHash: text('state_hash').notNull().unique(),
    userUid: text('user_uid').notNull().references(() => users.uid, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    codeVerifierCiphertext: text('code_verifier_ciphertext'),
    expiresAt: timestamp('expires_at').notNull(),
    consumedAt: timestamp('consumed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_integration_oauth_states_expiry').on(table.expiresAt),
    index('idx_integration_oauth_states_user').on(table.userUid),
  ],
);

export const oauthClients = pgTable('oauth_clients', {
  clientId: text('client_id').primaryKey(),
  clientName: text('client_name').notNull(),
  redirectUris: text('redirect_uris').notNull(),
  tokenEndpointAuthMethod: text('token_endpoint_auth_method').notNull().default('none'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const oauthAuthorizationCodes = pgTable(
  'oauth_authorization_codes',
  {
    id: serial('id').primaryKey(),
    codeHash: text('code_hash').notNull().unique(),
    clientId: text('client_id').notNull().references(() => oauthClients.clientId, { onDelete: 'cascade' }),
    userUid: text('user_uid').notNull().references(() => users.uid, { onDelete: 'cascade' }),
    redirectUri: text('redirect_uri').notNull(),
    scopes: text('scopes').notNull(),
    codeChallenge: text('code_challenge').notNull(),
    codeChallengeMethod: text('code_challenge_method').notNull().default('S256'),
    expiresAt: timestamp('expires_at').notNull(),
    consumedAt: timestamp('consumed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_oauth_authorization_codes_expiry').on(table.expiresAt),
    index('idx_oauth_authorization_codes_user').on(table.userUid),
  ],
);

export const oauthAccessTokens = pgTable(
  'oauth_access_tokens',
  {
    id: serial('id').primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    clientId: text('client_id').notNull().references(() => oauthClients.clientId, { onDelete: 'cascade' }),
    userUid: text('user_uid').notNull().references(() => users.uid, { onDelete: 'cascade' }),
    scopes: text('scopes').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    revokedAt: timestamp('revoked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_oauth_access_tokens_user').on(table.userUid),
    index('idx_oauth_access_tokens_expiry').on(table.expiresAt),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  submissions: many(proofSubmissions),
  activationCodes: many(activationCodes),
  notifications: many(notifications),
}));

export const proofSubmissionsRelations = relations(proofSubmissions, ({ one }) => ({
  user: one(users, {
    fields: [proofSubmissions.userId],
    references: [users.id],
  }),
  file: one(proofFiles, {
    fields: [proofSubmissions.id],
    references: [proofFiles.submissionId],
  }),
  activationCode: one(activationCodes, {
    fields: [proofSubmissions.id],
    references: [activationCodes.submissionId],
  }),
}));

export const activationCodesRelations = relations(activationCodes, ({ one }) => ({
  user: one(users, {
    fields: [activationCodes.userId],
    references: [users.id],
  }),
  submission: one(proofSubmissions, {
    fields: [activationCodes.submissionId],
    references: [proofSubmissions.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));
