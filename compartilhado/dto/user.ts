import type { User } from "../../drizzle/schema";

export type PublicUser = Pick<
  User,
  | "id"
  | "openId"
  | "name"
  | "email"
  | "loginMethod"
  | "role"
  | "bio"
  | "avatarUrl"
  | "institution"
  | "course"
  | "semester"
  | "birthDate"
  | "orcid"
  | "lattesUrl"
  | "researchGateUrl"
  | "publicProfile"
  | "weeklyDigestEnabled"
  | "lastDigestSentAt"
  | "createdAt"
  | "updatedAt"
  | "lastSignedIn"
>;

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    openId: user.openId,
    name: user.name,
    email: user.email,
    loginMethod: user.loginMethod,
    role: user.role,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    institution: user.institution,
    course: user.course,
    semester: user.semester,
    birthDate: user.birthDate,
    orcid: user.orcid,
    lattesUrl: user.lattesUrl,
    researchGateUrl: user.researchGateUrl,
    publicProfile: user.publicProfile,
    weeklyDigestEnabled: user.weeklyDigestEnabled,
    lastDigestSentAt: user.lastDigestSentAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastSignedIn: user.lastSignedIn,
  };
}
