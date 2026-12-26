import { isPaoIdLinkFeatureEnabled } from "@campus-qa/shared/paoid";

export {
  buildPaoIdExternalIdentitySyncPayload,
  buildPaoIdStartUrl,
  DEFAULT_PAOID_NOTIFY_PREFS,
  extractPaoIdStartToken,
  generatePaoIdLinkNonce,
  isPaoIdLinkFeatureEnabled,
  isValidDiscordUserId,
  isValidPaoIdSub,
  PAOID_LINK_FEATURE_FLAG_ENV,
  PAOID_LINK_TOKEN_DEFAULT_TTL_SECONDS,
  PAOID_LINK_TOKEN_MAX_TTL_SECONDS,
  signPaoIdLinkStartToken,
  verifyPaoIdLinkStartToken,
  type PaoIdExternalIdentityMetadata,
  type PaoIdExternalIdentitySyncPayload,
  type PaoIdLinkedVia,
  type PaoIdLinkRecord,
  type PaoIdLinkStartTokenPayload,
  type PaoIdLinkStatus,
  type PaoIdNotifyPrefs
} from "@campus-qa/shared/paoid";

export function isAdminPaoIdLinkEnabled(): boolean {
  return isPaoIdLinkFeatureEnabled(process.env.FEATURE_PAOID_LINK);
}
