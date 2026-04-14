"use server";

import { redirect } from "next/navigation";
import { getAdminUserByEmail, updateLastLogin, createSession, deleteSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/auth/password";

export interface LoginResult {
  success: boolean;
  error?: string;
}

/**
 * 로그인 처리
 */
export async function loginAction(formData: FormData): Promise<LoginResult> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { success: false, error: "이메일과 비밀번호를 입력해주세요." };
  }

  try {
    // 1. 이메일로 사용자 조회
    const user = await getAdminUserByEmail(email);

    if (!user) {
      return { success: false, error: "이메일 또는 비밀번호가 올바르지 않습니다." };
    }

    // 2. 계정 활성화 상태 확인
    if (!user.isActive) {
      return { success: false, error: "비활성화된 계정입니다. 관리자에게 문의하세요." };
    }

    // 3. 비밀번호 검증
    const isValidPassword = await verifyPassword(password, user.passwordHash);

    if (!isValidPassword) {
      return { success: false, error: "이메일 또는 비밀번호가 올바르지 않습니다." };
    }

    // 4. 세션 생성
    await createSession({
      userId: user.id,
      email: user.email,
      roleId: user.roleId,
      roleName: user.roleName,
    });

    // 5. 마지막 로그인 시간 업데이트
    await updateLastLogin(user.id);

    return { success: true };
  } catch (error) {
    console.error("로그인 오류:", error);
    return { success: false, error: "로그인 중 오류가 발생했습니다." };
  }
}

/**
 * 로그아웃 처리
 */
export async function logoutAction(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
