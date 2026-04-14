"use server";

import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE, type AdminTokenPayload } from "./types";
import { createToken, verifyToken } from "./jwt";

/**
 * 세션 생성 (로그인 시)
 */
export async function createSession(
  payload: Omit<AdminTokenPayload, "iat" | "exp">
): Promise<void> {
  const token = await createToken(payload);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/**
 * 세션 삭제 (로그아웃 시)
 */
export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * 현재 세션 조회
 */
export async function getSession(): Promise<AdminTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  return verifyToken(token);
}

/**
 * 세션 갱신 (토큰 재발급)
 */
export async function refreshSession(): Promise<boolean> {
  const session = await getSession();

  if (!session) {
    return false;
  }

  await createSession({
    userId: session.userId,
    email: session.email,
    roleId: session.roleId,
    roleName: session.roleName,
  });

  return true;
}
