/**
 * 비밀번호 해싱 및 검증
 * bcrypt 설치 후 사용 가능
 *
 * 설치: yarn add bcrypt && yarn add -D @types/bcrypt
 */

// bcrypt가 설치되지 않은 경우를 대비한 폴백
let bcryptModule: typeof import("bcrypt") | null = null;

async function getBcrypt() {
  if (!bcryptModule) {
    try {
      bcryptModule = await import("bcrypt");
    } catch {
      throw new Error("bcrypt 모듈이 설치되지 않았습니다. yarn add bcrypt를 실행해주세요.");
    }
  }
  return bcryptModule;
}

const SALT_ROUNDS = 12;

/**
 * 비밀번호 해싱
 */
export async function hashPassword(password: string): Promise<string> {
  const bcrypt = await getBcrypt();
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * 비밀번호 검증
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const bcrypt = await getBcrypt();
  return bcrypt.compare(password, hash);
}

/**
 * 비밀번호 유효성 검사
 * - 최소 8자
 * - 영문, 숫자 포함
 */
export function validatePassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: "비밀번호는 최소 8자 이상이어야 합니다." };
  }

  if (!/[a-zA-Z]/.test(password)) {
    return { valid: false, message: "비밀번호에 영문이 포함되어야 합니다." };
  }

  if (!/[0-9]/.test(password)) {
    return { valid: false, message: "비밀번호에 숫자가 포함되어야 합니다." };
  }

  return { valid: true };
}
