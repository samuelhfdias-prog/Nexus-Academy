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
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastSignedIn: user.lastSignedIn,
  };
}
