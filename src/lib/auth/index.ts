export {
  getSession,
  setSession,
  clearSession,
  isAuthenticated,
  subscribe,
  authHeader,
  idTokenHeader,
} from "./session";
export type { AuthSession, SignInTokens } from "./session";
export { useSession } from "./useSession";
export { isAdmin } from "./claims";
export { postSignInPath } from "./landing";
export {
  getGuestSessionId,
  setGuestSessionId,
  clearGuestSessionId,
  ensureGuestSession,
} from "./guest";
export { migrateGuestProgress } from "./migrate";
export {
  startSocialSignIn,
  consumePendingSocialSignIn,
  SOCIAL_PROVIDER_LABEL,
  OAUTH_CALLBACK_PATH,
  APPLE_SIGN_IN_ENABLED,
} from "./social";
export type { SocialProvider, PendingResult } from "./social";
