"use client";

import { useState } from "react";
import { approveApplication } from "@/app/admin/applications/actions";

interface ApprovalModalProps {
  applicationId: string;
  marketName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ApprovalModal({
  applicationId,
  marketName,
  onClose,
  onSuccess,
}: ApprovalModalProps) {
  const [loading, setLoading] = useState(false);

  const handleApprove = async () => {
    setLoading(true);
    try {
      // 임시 관리자 ID (실제로는 인증된 사용자 ID 사용)
      const adminUserId = "admin1";
      const result = await approveApplication(applicationId, adminUserId);

      if (result.success) {
        alert(result.message);
        onSuccess();
      } else {
        alert(`오류: ${result.message}`);
      }
    } catch (error: any) {
      alert(`승인 처리 실패: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 border border-gray-200">
        {/* 헤더 */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
            <svg
              className="w-6 h-6 text-dark"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-xl font-bold text-dark">입점 승인</h3>
            <p className="text-sm text-gray-500">신청서를 승인하시겠습니까?</p>
          </div>
        </div>

        {/* 내용 */}
        <div className="bg-primary-50 rounded-lg p-4 mb-6 border border-gray-200">
          <p className="text-sm text-gray-600 mb-2">
            <span className="font-semibold text-dark">마켓명:</span> {marketName}
          </p>
          <p className="text-sm text-gray-600">승인 시 다음 작업이 자동으로 수행됩니다:</p>
          <ul className="text-sm text-gray-600 list-disc list-inside mt-2 space-y-1">
            <li>마켓 생성</li>
            <li>셀러 연결</li>
            <li>문의 정보 등록</li>
            <li>정산 정보 등록</li>
            <li>사업자 정보 등록</li>
            <li>은행 계좌 등록</li>
          </ul>
        </div>

        {/* 버튼 */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 font-medium"
          >
            취소
          </button>
          <button
            onClick={handleApprove}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-dark text-white rounded-lg hover:bg-primary-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 font-medium"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                처리중...
              </>
            ) : (
              "승인하기"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
