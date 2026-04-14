"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getApplicationById } from "@/app/admin/applications/queries";
import { useResourcePermissions } from "@/lib/auth";
import {
  getApplicationStatusDisplay,
  getCountryFlag,
  formatDateTime,
  formatAddress,
} from "@/lib/utils";
import ApprovalModal from "@/components/admin/ApprovalModal";
import RejectionModal from "@/components/admin/RejectionModal";
import type { MarketVerificationRequest } from "@/types/admin.types";

export default function ApplicationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const applicationId = params.id as string;
  const { canUpdate } = useResourcePermissions("applications");

  const [application, setApplication] = useState<MarketVerificationRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showRejectionModal, setShowRejectionModal] = useState(false);

  // Service Role로 데이터 가져오기
  useEffect(() => {
    async function fetchApplication() {
      try {
        const data = await getApplicationById(applicationId);
        setApplication(data);
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.error("신청서 로딩 오류:", error);
        }
        setApplication(null);
      } finally {
        setLoading(false);
      }
    }

    fetchApplication();

    // 주기적으로 데이터 새로고침 (1분마다로 변경)
    const interval = setInterval(() => {
      // 페이지가 활성 상태일 때만 새로고침
      if (!document.hidden) {
        fetchApplication();
      }
    }, 60 * 1000); // 1분

    // 페이지 포커스 시 데이터 새로고침
    const handleFocus = () => {
      fetchApplication();
    };

    // 페이지 가시성 변경 시 처리
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchApplication();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 클린업
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [applicationId]);

  const handleApprovalSuccess = () => {
    setShowApprovalModal(false);
    // 페이지 새로고침하여 업데이트된 데이터 표시
    router.refresh();
    router.push("/admin/applications");
  };

  const handleRejectionSuccess = () => {
    setShowRejectionModal(false);
    // 페이지 새로고침하여 업데이트된 데이터 표시
    router.refresh();
    router.push("/admin/applications");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-dark border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">로딩 중...</p>
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">신청서를 찾을 수 없습니다.</p>
        <Link href="/admin/applications" className="text-dark hover:underline font-medium">
          목록으로 돌아가기 →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-dark">{application.sellerRealname}</h1>
            <span
              className={`px-3 py-1 text-sm rounded-full font-medium border ${getApplicationStatusDisplay(application).badgeClass}`}
            >
              {getApplicationStatusDisplay(application).text}
            </span>
            <span className="text-2xl">{getCountryFlag(application.country)}</span>
          </div>
          <p className="text-gray-600">회원가입 및 입점 신청 상세 정보</p>
        </div>
        <Link
          href="/admin/applications"
          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-primary-50 hover:border-dark transition-all flex items-center gap-2 font-medium"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          목록으로
        </Link>
      </div>

      {/* 📋 기본 정보 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">📋</span>
          기본 정보
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-600">신청일</p>
            <p className="font-medium text-dark">{formatDateTime(application.createdAt)}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">최종 수정일</p>
            <p className="font-medium text-dark">
              {application.updatedAt ? formatDateTime(application.updatedAt) : "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-600">이메일</p>
            <p className="font-medium text-dark flex items-center gap-2">
              {application.sellerEmail}
              <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full border border-green-200">
                ✓ 인증완료
              </span>
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-600">실명</p>
            <p className="font-medium text-dark">{application.sellerRealname}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">전화번호</p>
            <p className="font-medium text-dark">{application.sellerPhone}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">국가</p>
            <p className="font-medium text-dark">
              {getCountryFlag(application.country)}{" "}
              {application.country === "KR" ? "대한민국 (KR)" : "베트남 (VN)"}
            </p>
          </div>
        </div>
      </div>

      {/* 🏢 사업자 정보 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">🏢</span>
          사업자 정보
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {application.businessType && (
            <div>
              <p className="text-sm text-gray-600">사업자 유형</p>
              <p className="font-medium text-dark">
                {application.businessType === "individual" ? "개인사업자" : "법인사업자"}
              </p>
            </div>
          )}
          {application.businessName && (
            <div>
              <p className="text-sm text-gray-600">상호명</p>
              <p className="font-medium text-dark">{application.businessName}</p>
            </div>
          )}
          {application.businessRepresentativeName && (
            <div>
              <p className="text-sm text-gray-600">대표자명</p>
              <p className="font-medium text-dark">{application.businessRepresentativeName}</p>
            </div>
          )}
          {application.businessTaxCode && (
            <div>
              <p className="text-sm text-gray-600">사업자등록번호</p>
              <p className="font-medium text-dark">{application.businessTaxCode}</p>
            </div>
          )}
          {application.businessTaxType && (
            <div>
              <p className="text-sm text-gray-600">과세 유형</p>
              <p className="font-medium text-dark">{application.businessTaxType}</p>
            </div>
          )}
          {application.businessEcommerceCode && (
            <div>
              <p className="text-sm text-gray-600">통신판매업신고번호</p>
              <p className="font-medium text-dark">{application.businessEcommerceCode}</p>
            </div>
          )}
          {application.businessAddress && (
            <div>
              <p className="text-sm text-gray-600">사업장 주소</p>
              <p className="font-medium text-dark">{formatAddress(application.businessAddress)}</p>
            </div>
          )}
          {application.businessEmail && (
            <div>
              <p className="text-sm text-gray-600">사업자 이메일</p>
              <p className="font-medium text-dark">{application.businessEmail}</p>
            </div>
          )}
          {application.businessPhone && (
            <div>
              <p className="text-sm text-gray-600">사업자 전화번호</p>
              <p className="font-medium text-dark">{application.businessPhone}</p>
            </div>
          )}
        </div>
      </div>

      {/* 🛍️ 마켓 정보 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">🛍️</span>
          마켓 정보
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-600">마켓명</p>
            <p className="font-medium text-dark text-lg">{application.marketName}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">문의 전화</p>
            <p className="font-medium text-dark">{application.marketInquiryPhone}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">문의 이메일</p>
            <p className="font-medium text-dark">{application.marketInquiryEmail}</p>
          </div>
          {application.marketTag && (
            <div>
              <p className="text-sm text-gray-600">마켓 태그</p>
              <p className="font-medium text-dark">{application.marketTag}</p>
            </div>
          )}
          {application.marketStyles && application.marketStyles.length > 0 && (
            <div>
              <p className="text-sm text-gray-600 mb-2">판매 스타일</p>
              <div className="flex flex-wrap gap-2">
                {application.marketStyles.map((style: string, index: number) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-primary-100 text-dark text-sm rounded-full border border-gray-200"
                  >
                    {style}
                  </span>
                ))}
              </div>
            </div>
          )}
          {application.marketTargetAge && application.marketTargetAge.length > 0 && (
            <div>
              <p className="text-sm text-gray-600 mb-2">타겟 연령대</p>
              <div className="flex flex-wrap gap-2">
                {application.marketTargetAge.map((age: string, index: number) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-primary-100 text-dark text-sm rounded-full border border-gray-200"
                  >
                    {age}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ⚡ SNS 정보 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">⚡</span>
          SNS 정보
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.keys(application.sns).length > 0 ? (
            Object.entries(application.sns).map(([platform, id]) => (
              <div
                key={platform}
                className="flex items-center gap-3 p-3 bg-primary-50 rounded-lg border border-gray-200"
              >
                <div className="w-10 h-10 bg-dark rounded-full flex items-center justify-center text-white font-bold">
                  {platform[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-xs text-gray-600 capitalize">{platform}</p>
                  <p className="font-medium text-dark">{id}</p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-gray-500 col-span-3">등록된 SNS가 없습니다.</p>
          )}
        </div>
      </div>

      {/* 💰 정산 정보 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
        <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
          <span className="text-2xl">💰</span>
          정산 정보
        </h2>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-gray-600">은행</p>
              <p className="font-medium text-dark">{application.settlementBank}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">예금주</p>
              <p className="font-medium text-dark">{application.settlementBankAccountHolder}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">계좌번호</p>
              <p className="font-medium text-dark">{application.settlementBankAccountNumber}</p>
            </div>
          </div>

          {/* 통장 사본 */}
          {(() => {
            let files: any = application.files;
            if (typeof files === "string") {
              try {
                files = JSON.parse(files);
              } catch {
                files = undefined;
              }
            }

            // 배열에서 bankAccount 타입 파일 찾기
            const bankStatement = Array.isArray(files)
              ? files.find((file: any) => file.type === "bankAccount")
              : null;

            return bankStatement ? (
              <div className="pt-4 border-t border-gray-200">
                <p className="text-sm text-gray-600 mb-2">통장 사본</p>
                <a
                  href={bankStatement.url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200"
                  onClick={(e) => {
                    if (!bankStatement.url || !bankStatement.url.startsWith("http")) {
                      e.preventDefault();
                      alert("유효하지 않은 파일 URL입니다.");
                    }
                  }}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  통장 사본 다운로드 ({bankStatement.name})
                </a>
              </div>
            ) : null;
          })()}
        </div>
      </div>

      {/* 🚚 배송 정보 */}
      {(application.shippingCompanyId ||
        application.shippingFee ||
        application.shippingReturnFee) && (
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
          <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
            <span className="text-2xl">🚚</span>
            배송 정보
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {application.shippingCompanyId && (
              <div>
                <p className="text-sm text-gray-600">배송사</p>
                <p className="font-medium text-dark">{application.shippingCompanyId}</p>
              </div>
            )}
            {application.shippingFee !== undefined && (
              <div>
                <p className="text-sm text-gray-600">배송비</p>
                <p className="font-medium text-dark">
                  {application.shippingFee.toLocaleString()}원
                </p>
              </div>
            )}
            {application.shippingReturnFee !== undefined && (
              <div>
                <p className="text-sm text-gray-600">반품 배송비</p>
                <p className="font-medium text-dark">
                  {application.shippingReturnFee.toLocaleString()}원
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 📎 첨부 파일 */}
      {(() => {
        // JSONB 파싱 처리
        let files: any = application.files;

        if (typeof files === "string") {
          try {
            files = JSON.parse(files);
          } catch {
            files = undefined;
          }
        }

        // 파일이 배열인지 확인
        const hasFiles = Array.isArray(files) && files.length > 0;

        // 파일 타입별 한글 이름 매핑
        const getFileTypeName = (type: string) => {
          const typeMap: Record<string, string> = {
            logo: "로고",
            businessLicense: "사업자등록증",
            ecommerceLicense: "통신판매업신고증",
            bankAccount: "통장 사본",
            idCard: "신분증 사본",
            taxDocument: "세금 관련 서류",
          };
          return typeMap[type] || type;
        };

        return (
          <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
            <h2 className="text-xl font-bold text-dark mb-4 flex items-center gap-2">
              <span className="text-2xl">📎</span>
              첨부 파일
            </h2>
            {hasFiles ? (
              <div className="space-y-3">
                {files.map((file: any, index: number) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors border border-gray-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <svg
                          className="w-5 h-5 text-blue-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <div>
                        <p className="font-medium text-dark">{getFileTypeName(file.type)}</p>
                        <p className="text-xs text-gray-500">
                          {file.name} · {file.mimeType?.split("/")[1]?.toUpperCase() || "파일"}
                        </p>
                      </div>
                    </div>
                    <a
                      href={file.url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                      onClick={(e) => {
                        if (!file.url || !file.url.startsWith("http")) {
                          e.preventDefault();
                          alert("유효하지 않은 파일 URL입니다.");
                        }
                      }}
                    >
                      다운로드
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                <svg
                  className="w-12 h-12 text-gray-400 mx-auto mb-3"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <p className="text-gray-500 font-medium">첨부된 파일이 없습니다</p>
                <p className="text-sm text-gray-400 mt-1">셀러가 파일을 첨부하지 않았습니다</p>
              </div>
            )}
          </div>
        );
      })()}

      {/* 반려 사유 (어드민 반려인 경우만 표시) */}
      {application.status === "rejected" && application.rejectReason && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-xl font-bold text-red-900 mb-3 flex items-center gap-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            반려 사유
          </h2>
          <p className="text-red-700 whitespace-pre-wrap">{application.rejectReason}</p>
        </div>
      )}

      {/* 작성 취소 안내 (사용자가 작성 중 취소한 경우) */}
      {application.status === "rejected" && !application.rejectReason && !application.reviewedBy && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p className="text-gray-600 text-sm">사용자가 작성 중 취소한 건입니다. 어드민 반려가 아닙니다.</p>
        </div>
      )}

      {/* 승인/반려 버튼 (pending 상태일 때만 표시) */}
      {canUpdate && application.status === "pending" && (
        <div className="bg-white rounded-lg shadow-md p-6 border-2 border-dashed border-gray-300">
          <h2 className="text-xl font-bold text-dark mb-3 flex items-center gap-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            승인/반려 처리
          </h2>
          <p className="text-gray-600 mb-4">신청서를 검토하고 승인 또는 반려 처리하세요.</p>
          <div className="flex gap-3">
            <button
              onClick={() => setShowApprovalModal(true)}
              className="flex-1 px-6 py-3 bg-dark text-white rounded-lg hover:bg-primary-800 transition-all font-medium flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              승인하기
            </button>
            <button
              onClick={() => setShowRejectionModal(true)}
              className="flex-1 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all font-medium flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              반려하기
            </button>
          </div>
        </div>
      )}

      {/* 모달 */}
      {showApprovalModal && (
        <ApprovalModal
          applicationId={application.id}
          marketName={application.marketName}
          onClose={() => setShowApprovalModal(false)}
          onSuccess={handleApprovalSuccess}
        />
      )}

      {showRejectionModal && (
        <RejectionModal
          applicationId={application.id}
          marketName={application.marketName}
          onClose={() => setShowRejectionModal(false)}
          onSuccess={handleRejectionSuccess}
        />
      )}
    </div>
  );
}
