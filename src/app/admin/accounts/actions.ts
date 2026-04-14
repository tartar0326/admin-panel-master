"use server";

import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseClient";

/**
 * 사용자 계정 상태 변경 (활성화/비활성화)
 */
export async function updateUserStatus(
  userId: string,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("accounts", "update");
  try {
    if (isActive) {
      // 계정 활성화 (ban 해제)
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ban_duration: "none",
      });

      if (error) {
        console.error("계정 활성화 오류:", error);
        return { success: false, error: error.message };
      }
    } else {
      // 계정 비활성화 (ban)
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        ban_duration: "876000h", // 100년 (실질적으로 영구 정지)
      });

      if (error) {
        console.error("계정 비활성화 오류:", error);
        return { success: false, error: error.message };
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error("계정 상태 변경 실패:", error);
    return { success: false, error: error.message || "계정 상태 변경에 실패했습니다." };
  }
}

/**
 * 사용자 계정 삭제
 */
export async function deleteUser(userId: string): Promise<{ success: boolean; error?: string }> {
  await requirePermission("accounts", "delete");
  try {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (error) {
      console.error("계정 삭제 오류:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("계정 삭제 실패:", error);
    return { success: false, error: error.message || "계정 삭제에 실패했습니다." };
  }
}

/**
 * 사용자 역할 변경 (셀러/바이어)
 */
export async function updateUserRole(
  userId: string,
  role: "seller" | "buyer"
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("accounts", "update");
  try {
    // 현재 사용자 정보 가져오기
    const { data: userData, error: getUserError } =
      await supabaseAdmin.auth.admin.getUserById(userId);

    if (getUserError || !userData?.user) {
      return { success: false, error: "사용자를 찾을 수 없습니다." };
    }

    const currentMetadata = userData.user.user_metadata || {};

    // 역할 업데이트
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...currentMetadata,
        role: role,
      },
    });

    if (error) {
      console.error("역할 변경 오류:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("역할 변경 실패:", error);
    return { success: false, error: error.message || "역할 변경에 실패했습니다." };
  }
}

/**
 * 사용자 이메일 변경
 */
export async function updateUserEmail(
  userId: string,
  newEmail: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("accounts", "update");
  try {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      email: newEmail,
    });

    if (error) {
      console.error("이메일 변경 오류:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("이메일 변경 실패:", error);
    return { success: false, error: error.message || "이메일 변경에 실패했습니다." };
  }
}

/**
 * 사용자 비밀번호 재설정 (관리자가 직접 설정)
 */
export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  await requirePermission("accounts", "update");
  try {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      console.error("비밀번호 재설정 오류:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: any) {
    console.error("비밀번호 재설정 실패:", error);
    return { success: false, error: error.message || "비밀번호 재설정에 실패했습니다." };
  }
}
