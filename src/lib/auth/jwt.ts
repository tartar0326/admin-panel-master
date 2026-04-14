import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import type { AdminTokenPayload } from "./types";

const JWT_SECRET = new TextEncoder().encode(
  process.env.ADMIN_JWT_SECRET || "fallback-secret-change-in-production"
);

const JWT_ISSUER = "teenz-admin";
const JWT_AUDIENCE = "teenz-admin-panel";

/**
 * JWT 토큰 생성
 */
export async function createToken(
  payload: Omit<AdminTokenPayload, "iat" | "exp">
): Promise<string> {
  const token = await new SignJWT({
    userId: payload.userId,
    email: payload.email,
    roleId: payload.roleId,
    roleName: payload.roleName,
  } as JWTPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setExpirationTime("24h")
    .sign(JWT_SECRET);

  return token;
}

/**
 * JWT 토큰 검증
 */
export async function verifyToken(token: string): Promise<AdminTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    return {
      userId: payload.userId as string,
      email: payload.email as string,
      roleId: payload.roleId as string,
      roleName: payload.roleName as string,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch (error) {
    console.error("JWT 검증 실패:", error);
    return null;
  }
}

/**
 * 토큰에서 페이로드 추출 (검증 없이)
 */
export function decodeToken(token: string): AdminTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = JSON.parse(atob(parts[1]));
    return {
      userId: payload.userId,
      email: payload.email,
      roleId: payload.roleId,
      roleName: payload.roleName,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
