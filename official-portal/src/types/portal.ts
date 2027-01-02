export interface ConnectedDevice {
  id: number;
  deviceName: string;
  platform: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
}

export interface PortalUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: 'member' | 'admin' | string;
  membershipStatus: 'standard' | 'premium' | 'suspended' | string;
  premiumStatus: 'none' | 'pending' | 'approved' | 'rejected' | string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface ProofSubmissionSummary {
  id: number;
  channelUrl: string;
  subscribedConfirmed: boolean;
  status: 'pending' | 'approved' | 'rejected' | string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  hasFile: boolean;
  reviewNote: string | null;
  reviewedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface ActivationCodeInfo {
  id: number;
  codeValue: string | null;
  codeMasked: string;
  status: 'active' | 'revoked' | string;
  revokedReason?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface PremiumState {
  latestSubmission: ProofSubmissionSummary | null;
  submissions: ProofSubmissionSummary[];
  activationCode: ActivationCodeInfo | null;
}

export interface PortalNotification {
  id: number;
  title: string;
  message: string;
  category: 'info' | 'success' | 'warning' | 'error' | string;
  isRead: boolean;
  createdAt: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  body: string;
  tone: 'info' | 'gold' | 'alert' | string;
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseAsset {
  name: string;
  size: number;
  downloadCount: number;
  browserDownloadUrl: string;
  contentType: string;
}

export interface GitHubReleaseInfo {
  available: boolean;
  repoUrl: string;
  releasePageUrl: string;
  tagName?: string;
  name?: string;
  publishedAt?: string;
  body?: string;
  prerelease?: boolean;
  assets: ReleaseAsset[];
  reason?: string;
  fetchedAt: string;
}

export interface PortalDisplaySettings {
  customBannerNote: string;
  showAssets: boolean;
  showNotesPreview: boolean;
  onekeyLaunchLabel: string;
  terminalLaunchLabel: string;
  ownerBio: string;
  ownerContactEmail: string;
}

export interface MfaStatus { emailVerified: boolean; authenticatorEnabled: boolean; recoveryAcknowledged: boolean; sessionVerified?: boolean; required: boolean; enforcementActive: boolean; deadline: string; remindAt?: string | null; complete: boolean; }

export interface MePayload {
  mfa: MfaStatus;
  user: PortalUser;
  isAdmin: boolean;
  canClaimInitialAdmin: boolean;
  premium: PremiumState;
  notifications: PortalNotification[];
  announcements: AnnouncementItem[];
  portalSettings: PortalDisplaySettings;
}

export interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  membershipStatus: string;
  premiumStatus: string;
  createdAt: string;
}

export interface AdminSubmissionRow {
  id: number;
  userId: number;
  userEmail: string;
  userDisplayName: string;
  status: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  hasFile: boolean;
  reviewNote: string | null;
  reviewedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface AdminCodeRow {
  id: number;
  submissionId: number;
  userId: number;
  userEmail: string;
  userDisplayName: string;
  codeMasked: string;
  status: string;
  revokedReason: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface AuditLogRow {
  id: number;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: string | null;
  createdAt: string;
}

export interface AdminOverviewPayload {
  stats: {
    totalUsers: number;
    pendingSubmissions: number;
    activeCodes: number;
    premiumMembers: number;
  };
  users: AdminUserRow[];
  submissions: AdminSubmissionRow[];
  codes: AdminCodeRow[];
  announcements: AnnouncementItem[];
  activity: AuditLogRow[];
  portalSettings: PortalDisplaySettings;
  configWarnings: {
    envAllowlistConfigured: boolean;
    activationSecretConfigured: boolean;
  };
}

export type PortalRoute =
  | 'overview'
  | 'release'
  | 'premium'
  | 'ecosystem'
  | 'developer'
  | 'api'
  | 'profile'
  | 'admin'
  | 'pair'
  | 'privacy'
  | 'terms'
  | 'not-found';
