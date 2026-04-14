/**
 * 사용자 피드백 공통 레이어.
 * 현재는 alert 사용, 추후 토스트/스낵바로 교체 가능.
 */
export function showError(message: string): void {
  alert(message);
}

export function showSuccess(message: string): void {
  alert(message);
}
