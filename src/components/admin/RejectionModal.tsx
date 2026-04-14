"use client";

import { useState } from "react";
import { rejectApplication } from "@/app/admin/applications/actions";

interface RejectionModalProps {
  applicationId: string;
  marketName: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function RejectionModal({
  applicationId,
  marketName,
  onClose,
  onSuccess,
}: RejectionModalProps) {
  const [loading, setLoading] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleReject = async () => {
    // 검증
    if (reason.trim().length < 10) {
      setError("반려 사유는 최소 10자 이상 입력해주세요.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // 임시 관리자 ID (실제로는 인증된 사용자 ID 사용)
      const adminUserId = "admin1";
      const result = await rejectApplication(applicationId, reason, adminUserId);

      if (result.success) {
        alert(result.message);
        onSuccess();
      } else {
        setError(result.message);
      }
    } catch (error: any) {
      setError(`반려 처리 실패: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 border border-gray-200">
        {/* 헤더 */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
            <svg
              className="w-6 h-6 text-red-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-xl font-bold text-dark">입점 반려</h3>
            <p className="text-sm text-gray-500">신청서를 반려하시겠습니까?</p>
          </div>
        </div>

        {/* 내용 */}
        <div className="mb-4">
          <p className="text-sm text-gray-600 mb-3">
            <span className="font-semibold text-dark">마켓명:</span> {marketName}
          </p>

          <label className="block text-sm font-medium text-dark mb-2">
            반려 사유 <span className="text-red-600">*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="반려 사유를 최소 10자 이상 입력해주세요..."
            rows={4}
            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none transition-all ${
              error ? "border-red-500" : "border-gray-300"
            }`}
          />
          <div className="flex justify-between items-center mt-1">
            {error && <p className="text-xs text-red-600">{error}</p>}
            <p
              className={`text-xs ml-auto font-medium ${reason.length >= 10 ? "text-green-600" : "text-gray-500"}`}
            >
              {reason.length}/10자 이상
            </p>
          </div>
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
            onClick={handleReject}
            disabled={loading || reason.trim().length < 10}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 font-medium"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                처리중...
              </>
            ) : (
              "반려하기"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
