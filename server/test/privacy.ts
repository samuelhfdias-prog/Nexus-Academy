import { PRIVACY_POLICY_VERSION } from "@shared/privacy";

/** Campos de aceite da política exigidos pelo cadastro. */
export const PRIVACY_OK = {
  acceptPrivacy: true as const,
  privacyVersion: PRIVACY_POLICY_VERSION,
};
