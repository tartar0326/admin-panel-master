"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useResourcePermissions } from "@/lib/auth";
import { fetchJson } from "@/lib/fetch";
import { showError, showSuccess } from "@/lib/notify";
import { formatAddress, getCountryFlag, formatDateTime, getApplicationStatusDisplay } from "@/lib/utils";
import {
  createOrUpdateVerificationRequest,
  uploadApplicationFile,
  syncApplicationFromMarket,
} from "@/app/admin/markets/actions";

export default function MarketApplicationPage() {
  const params = useParams();
  const router = useRouter();
  const marketId = params.id as string;
  const { canUpdate } = useResourcePermissions("markets");

  const [market, setMarket] = useState<any>(null);
  const [application, setApplication] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingApplication, setEditingApplication] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [syncingFromMarket, setSyncingFromMarket] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchJson<{ application_data?: unknown }>(`/api/markets/${marketId}`);
      setMarket(data);
      setApplication(normalizeApplicationData(data.application_data));
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("데이터 조회 실패:", error);
      }
      showError("데이터를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, [marketId]);

  /** API는 camelCase, 페이지는 snake_case 사용 → 통일 */
  function normalizeApplicationData(raw: any) {
    if (!raw) return null;
    return {
      ...raw,
      seller_realname: raw.seller_realname ?? raw.sellerRealname,
      seller_email: raw.seller_email ?? raw.sellerEmail,
      seller_phone: raw.seller_phone ?? raw.sellerPhone,
      business_type: raw.business_type ?? raw.businessType,
      business_name: raw.business_name ?? raw.businessName,
      business_representative_name: raw.business_representative_name ?? raw.businessRepresentativeName,
      business_tax_code: raw.business_tax_code ?? raw.businessTaxCode,
      business_tax_type: raw.business_tax_type ?? raw.businessTaxType,
      business_ecommerce_code: raw.business_ecommerce_code ?? raw.businessEcommerceCode,
      business_address: raw.business_address ?? raw.businessAddress,
      business_email: raw.business_email ?? raw.businessEmail,
      market_name: raw.market_name ?? raw.marketName,
      market_tag: raw.market_tag ?? raw.marketTag,
      market_styles: raw.market_styles ?? raw.marketStyles,
      market_target_age: raw.market_target_age ?? raw.marketTargetAge,
      market_inquiry_email: raw.market_inquiry_email ?? raw.marketInquiryEmail,
      market_inquiry_phone: raw.market_inquiry_phone ?? raw.marketInquiryPhone,
      settlement_bank: raw.settlement_bank ?? raw.settlementBank,
      settlement_bank_account_holder: raw.settlement_bank_account_holder ?? raw.settlementBankAccountHolder,
      settlement_bank_account_number: raw.settlement_bank_account_number ?? raw.settlementBankAccountNumber,
      shipping_company_id: raw.shipping_company_id ?? raw.shippingCompanyId,
      shipping_fee: raw.shipping_fee ?? raw.shippingFee,
      shipping_return_fee: raw.shipping_return_fee ?? raw.shippingReturnFee,
      reject_reason: raw.reject_reason ?? raw.rejectReason,
      created_at: raw.created_at ?? raw.createdAt,
      updated_at: raw.updated_at ?? raw.updatedAt,
    };
  }

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!market) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">마켓을 찾을 수 없습니다.</p>
        <Link href="/admin/markets" className="text-primary-600 hover:underline mt-2 inline-block">
          목록으로 돌아가기
        </Link>
      </div>
    );
  }

  // 입점 신청서가 없어도 작성할 수 있도록 폼 표시

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/admin/markets/${marketId}`}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg
              className="w-6 h-6 text-gray-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-dark">입점 신청서</h1>
            <p className="text-sm text-gray-500 mt-1">
              마켓: {market.descriptions?.ko || market.tag}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canUpdate && application && (
            <button
              onClick={async () => {
                if (!confirm("마켓 정보(사업자/문의/정산/배송 등)를 입점 신청서에 덮어쓸까요?")) return;
                setSyncingFromMarket(true);
                try {
                  const result = await syncApplicationFromMarket(marketId);
                  if (result.success) {
                    alert(result.message);
                    await fetchData();
                  } else {
                    alert(result.message || "복사에 실패했습니다.");
                  }
                } catch (error) {
                  console.error("마켓 정보 복사 오류:", error);
                  alert("복사 중 오류가 발생했습니다.");
                } finally {
                  setSyncingFromMarket(false);
                }
              }}
              disabled={syncingFromMarket}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 text-sm font-medium disabled:opacity-50"
            >
              {syncingFromMarket ? "복사 중..." : "마켓 정보에서 복사"}
            </button>
          )}
          {canUpdate && (
            <button
              onClick={() => {
                setEditingApplication(application || {});
                setShowEditModal(true);
              }}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-medium"
            >
              {application ? "수정하기" : "작성하기"}
            </button>
          )}
        </div>
      </div>

      {/* 입점 신청서가 없을 때 안내 및 작성 폼 바로 표시 */}
      {canUpdate && !application && (
        <div className="space-y-6">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <svg
                className="w-6 h-6 text-yellow-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div>
                <p className="font-medium text-yellow-800">입점 신청서가 없습니다</p>
                <p className="text-sm text-yellow-700 mt-1">
                  아래 폼을 작성하여 입점 신청서를 생성하세요.
                </p>
              </div>
            </div>
          </div>

          {/* 작성 폼 직접 표시 */}
          <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
            <h2 className="text-xl font-bold text-dark mb-6">입점 신청서 작성</h2>
            <ApplicationEditForm
              application={{}}
              market={market}
              isNew={true}
              onSave={async (data) => {
                setSaving(true);
                try {
                  const result = await createOrUpdateVerificationRequest(marketId, null, data);
                  if (result.success) {
                    alert(result.message);
                    await fetchData();
                  } else {
                    alert(result.message);
                  }
                } catch (error) {
                  console.error("저장 오류:", error);
                  alert("저장 중 오류가 발생했습니다.");
                } finally {
                  setSaving(false);
                }
              }}
              onCancel={() => {
                // 입점 신청서가 없을 때는 취소 버튼을 숨기거나 아무 동작 안 함
              }}
              saving={saving}
              hideCancel={true}
              canUpdate={canUpdate}
            />
          </div>
        </div>
      )}

      {/* 입점 신청서 정보 */}
      {application && (
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 셀러 정보 */}
            <div>
              <h3 className="text-lg font-semibold text-dark mb-4 flex items-center gap-2">
                <span className="text-xl">👤</span>
                셀러 정보
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">이름</p>
                  <p className="text-sm font-medium text-dark">
                    {application.seller_realname || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">이메일</p>
                  <p className="text-sm font-medium text-dark">{application.seller_email || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">전화번호</p>
                  <p className="text-sm font-medium text-dark">{application.seller_phone || "-"}</p>
                </div>
              </div>
            </div>

            {/* 사업자 정보 */}
            <div>
              <h3 className="text-lg font-semibold text-dark mb-4 flex items-center gap-2">
                <span className="text-xl">🏢</span>
                사업자 정보
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">사업자 유형</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_type === "individual" ? "개인사업자" : "법인사업자"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">사업자명</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_name || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">대표자명</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_representative_name || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">사업자등록번호</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_tax_code || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">과세 유형</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_tax_type === "general"
                      ? "일반과세"
                      : application.business_tax_type === "simplified"
                        ? "간이과세"
                        : application.business_tax_type === "exempt"
                          ? "면세"
                          : application.business_tax_type || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">통신판매업신고번호</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_ecommerce_code || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">사업자 이메일</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_email || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">사업자 주소</p>
                  <p className="text-sm font-medium text-dark">
                    {application.business_address
                      ? typeof application.business_address === "object"
                        ? `${application.business_address.address || ""}${application.business_address.detailed_address ? ` ${application.business_address.detailed_address}` : ""}${application.business_address.zip_code ? ` (${application.business_address.zip_code})` : ""}`
                        : application.business_address
                      : "-"}
                  </p>
                </div>
              </div>
            </div>

            {/* 마켓 정보 */}
            <div>
              <h3 className="text-lg font-semibold text-dark mb-4 flex items-center gap-2">
                <span className="text-xl">🏪</span>
                마켓 정보
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">마켓명</p>
                  <p className="text-sm font-medium text-dark">{application.market_name || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">마켓 태그</p>
                  <p className="text-sm font-medium text-dark">{application.market_tag || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">문의 이메일</p>
                  <p className="text-sm font-medium text-dark">
                    {application.market_inquiry_email || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">문의 전화번호</p>
                  <p className="text-sm font-medium text-dark">
                    {application.market_inquiry_phone || "-"}
                  </p>
                </div>
                {application.market_styles && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">스타일</p>
                    <p className="text-sm font-medium text-dark">
                      {Array.isArray(application.market_styles)
                        ? application.market_styles.join(", ")
                        : typeof application.market_styles === "object"
                          ? Object.values(application.market_styles).join(", ")
                          : application.market_styles}
                    </p>
                  </div>
                )}
                {application.market_target_age && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">타겟 연령</p>
                    <p className="text-sm font-medium text-dark">
                      {Array.isArray(application.market_target_age)
                        ? application.market_target_age.join(", ")
                        : typeof application.market_target_age === "object"
                          ? Object.values(application.market_target_age).join(", ")
                          : application.market_target_age}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 정산 정보 */}
            <div>
              <h3 className="text-lg font-semibold text-dark mb-4 flex items-center gap-2">
                <span className="text-xl">💰</span>
                정산 정보
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-gray-500 mb-1">은행</p>
                  <p className="text-sm font-medium text-dark">
                    {application.settlement_bank || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">예금주</p>
                  <p className="text-sm font-medium text-dark">
                    {application.settlement_bank_account_holder || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">계좌번호</p>
                  <p className="text-sm font-medium text-dark">
                    {application.settlement_bank_account_number || "-"}
                  </p>
                </div>
              </div>
            </div>

            {/* 배송 정보 */}
            {(application.shipping_company_id ||
              application.shipping_fee ||
              application.shipping_return_fee) && (
              <div>
                <h3 className="text-lg font-semibold text-dark mb-4 flex items-center gap-2">
                  <span className="text-xl">🚚</span>
                  배송 정보
                </h3>
                <div className="space-y-3">
                  {application.shipping_company_id && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">배송사</p>
                      <p className="text-sm font-medium text-dark">
                        {application.shipping_company_id}
                      </p>
                    </div>
                  )}
                  {application.shipping_fee !== undefined && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">배송비</p>
                      <p className="text-sm font-medium text-dark">
                        {application.shipping_fee.toLocaleString()}원
                      </p>
                    </div>
                  )}
                  {application.shipping_return_fee !== undefined && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">반품 배송비</p>
                      <p className="text-sm font-medium text-dark">
                        {application.shipping_return_fee.toLocaleString()}원
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SNS 정보 */}
            {application.sns &&
              typeof application.sns === "object" &&
              Object.keys(application.sns).length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-dark mb-4 flex items-center gap-2">
                    <span className="text-xl">📱</span>
                    SNS 정보
                  </h3>
                  <div className="space-y-3">
                    {Object.entries(application.sns).map(([key, value]: [string, any]) => (
                      <div key={key}>
                        <p className="text-xs text-gray-500 mb-1">{key}</p>
                        <p className="text-sm font-medium text-dark">{value || "-"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>

          {/* 메타 정보 */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span>신청일: {formatDateTime(application.createdAt ?? application.created_at)}</span>
              <span>수정일: {formatDateTime(application.updatedAt ?? application.updated_at)}</span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium border ${getApplicationStatusDisplay(application).badgeClass}`}
              >
                {getApplicationStatusDisplay(application).text}
              </span>
              {application.reject_reason && (
                <span className="text-red-600">반려 사유: {application.reject_reason}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 첨부 파일 */}
      {market.application_files &&
        (() => {
          let files = market.application_files;
          if (typeof files === "string") {
            try {
              files = JSON.parse(files);
            } catch (e) {
              files = null;
            }
          }
          const hasFiles = Array.isArray(files) && files.length > 0;

          if (!hasFiles) return null;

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
            </div>
          );
        })()}

      {/* 작성/수정 모달 */}
      {showEditModal && editingApplication !== null && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-dark">
                {application ? "입점 신청서 수정" : "입점 신청서 작성"}
              </h3>
            </div>
            <div className="p-6">
              <ApplicationEditForm
                application={editingApplication}
                market={market}
                isNew={!application}
                onSave={async (data) => {
                  setSaving(true);
                  try {
                    const result = await createOrUpdateVerificationRequest(
                      marketId,
                      application?.id || null,
                      data
                    );
                    if (result.success) {
                      alert(result.message);
                      setShowEditModal(false);
                      setEditingApplication(null);
                      await fetchData();
                    } else {
                      alert(result.message);
                    }
                  } catch (error) {
                    console.error("저장 오류:", error);
                    alert("저장 중 오류가 발생했습니다.");
                  } finally {
                    setSaving(false);
                  }
                }}
                onCancel={() => {
                  setShowEditModal(false);
                  setEditingApplication(null);
                }}
                saving={saving}
                hideCancel={false}
                canUpdate={canUpdate}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 입점 신청서 작성/수정 폼 컴포넌트
function ApplicationEditForm({
  application,
  market,
  isNew,
  onSave,
  onCancel,
  saving,
  hideCancel = false,
  canUpdate = true,
}: {
  application: any;
  market: any;
  isNew: boolean;
  onSave: (data: any) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
  hideCancel?: boolean;
  canUpdate?: boolean;
}) {
  // market_styles, market_target_age, sns, files 초기화
  const getInitialArray = (value: any): string[] => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const getInitialObject = (value: any): Record<string, string> => {
    if (!value) return {};
    if (typeof value === "object" && !Array.isArray(value)) return value;
    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        return typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    }
    return {};
  };

  type FileItem = { url: string; name: string; type: string; mimeType: string };
  const getInitialFiles = (value: any): FileItem[] => {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.filter(
        (item): item is FileItem =>
          item &&
          typeof item === "object" &&
          typeof item.url === "string" &&
          typeof item.name === "string" &&
          typeof item.type === "string" &&
          typeof item.mimeType === "string"
      );
    }
    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? getInitialFiles(parsed) : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const [formData, setFormData] = useState({
    seller_realname: application.seller_realname || "",
    seller_email: application.seller_email || "",
    seller_phone: application.seller_phone || "",
    business_type: application.business_type || "individual",
    business_name: application.business_name || "",
    business_representative_name: application.business_representative_name || "",
    business_tax_code: application.business_tax_code || "",
    business_tax_type: application.business_tax_type || "",
    business_ecommerce_code: application.business_ecommerce_code || "",
    business_address: application.business_address
      ? typeof application.business_address === "object"
        ? application.business_address.address || ""
        : application.business_address
      : "",
    business_email: application.business_email || "",
    market_name: application.market_name || market.descriptions?.ko || "",
    market_tag: application.market_tag || market.tag || "",
    market_styles: getInitialArray(application.market_styles),
    market_target_age: getInitialArray(application.market_target_age),
    market_inquiry_email: application.market_inquiry_email || "",
    market_inquiry_phone: application.market_inquiry_phone || "",
    sns: getInitialObject(application.sns),
    settlement_bank: application.settlement_bank || "",
    settlement_bank_account_holder: application.settlement_bank_account_holder || "",
    settlement_bank_account_number: application.settlement_bank_account_number || "",
    shipping_company_id: application.shipping_company_id || "",
    shipping_fee: application.shipping_fee || 0,
    shipping_return_fee: application.shipping_return_fee || 0,
    files: getInitialArray(application.files), // files는 배열 형태로 저장됨
  });

  // 파일 업로드 상태 (application.files는 객체 배열로 저장됨)
  const [uploadingFiles, setUploadingFiles] = useState<Record<string, boolean>>({});
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<{ url: string; name: string; type: string; mimeType: string }>
  >(() => getInitialFiles(application.files));

  // 파일 업로드 핸들러
  const handleFileUpload = async (file: File, fileType: string) => {
    try {
      setUploadingFiles((prev) => ({ ...prev, [fileType]: true }));

      const result = await uploadApplicationFile(market.id, file, fileType);

      if (result.success && result.url) {
        const newFile = {
          url: result.url,
          name: file.name,
          type: fileType,
          mimeType: file.type,
        };

        // 기존 같은 타입의 파일 제거 후 새 파일 추가
        setUploadedFiles((prev) => [...prev.filter((f) => f.type !== fileType), newFile]);
      } else {
        alert(result.error || "파일 업로드에 실패했습니다.");
      }
    } catch (error) {
      console.error("File upload error:", error);
      alert("파일 업로드 중 오류가 발생했습니다.");
    } finally {
      setUploadingFiles((prev) => ({ ...prev, [fileType]: false }));
    }
  };

  const handleFileDelete = (fileType: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.type !== fileType));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // 업로드된 파일들을 formData에 포함
    const submitData = {
      ...formData,
      files: uploadedFiles.length > 0 ? uploadedFiles : null,
    };
    await onSave(submitData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 셀러 정보 */}
        <div className="space-y-4">
          <h4 className="font-semibold text-dark">셀러 정보</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
            <input
              type="text"
              value={formData.seller_realname}
              onChange={(e) => setFormData({ ...formData, seller_realname: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
            <input
              type="email"
              value={formData.seller_email}
              onChange={(e) => setFormData({ ...formData, seller_email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">전화번호</label>
            <input
              type="tel"
              value={formData.seller_phone}
              onChange={(e) => setFormData({ ...formData, seller_phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
        </div>

        {/* 사업자 정보 */}
        <div className="space-y-4">
          <h4 className="font-semibold text-dark">사업자 정보</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자 유형</label>
            <select
              value={formData.business_type}
              onChange={(e) => setFormData({ ...formData, business_type: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="individual">개인사업자</option>
              <option value="corporate">법인사업자</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자명</label>
            <input
              type="text"
              value={formData.business_name}
              onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">대표자명</label>
            <input
              type="text"
              value={formData.business_representative_name}
              onChange={(e) =>
                setFormData({ ...formData, business_representative_name: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자등록번호</label>
            <input
              type="text"
              value={formData.business_tax_code}
              onChange={(e) => setFormData({ ...formData, business_tax_code: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자 이메일</label>
            <input
              type="email"
              value={formData.business_email}
              onChange={(e) => setFormData({ ...formData, business_email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자 주소</label>
            <input
              type="text"
              value={formData.business_address}
              onChange={(e) => setFormData({ ...formData, business_address: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
        </div>

        {/* 마켓 정보 */}
        <div className="space-y-4">
          <h4 className="font-semibold text-dark">마켓 정보</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">마켓명</label>
            <input
              type="text"
              value={formData.market_name}
              onChange={(e) => setFormData({ ...formData, market_name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">마켓 태그</label>
            <input
              type="text"
              value={formData.market_tag}
              onChange={(e) => setFormData({ ...formData, market_tag: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">문의 이메일</label>
            <input
              type="email"
              value={formData.market_inquiry_email}
              onChange={(e) => setFormData({ ...formData, market_inquiry_email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">문의 전화번호</label>
            <input
              type="tel"
              value={formData.market_inquiry_phone}
              onChange={(e) => setFormData({ ...formData, market_inquiry_phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              마켓 스타일 (복수 선택 가능)
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                "formal",
                "casual",
                "sporty",
                "vintage",
                "minimal",
                "street",
                "romantic",
                "bohemian",
              ].map((style) => (
                <label key={style} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.market_styles.includes(style)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setFormData({
                          ...formData,
                          market_styles: [...formData.market_styles, style],
                        });
                      } else {
                        setFormData({
                          ...formData,
                          market_styles: formData.market_styles.filter((s) => s !== style),
                        });
                      }
                    }}
                    className="mr-2"
                  />
                  <span className="text-sm">{style}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              타겟 연령대 (복수 선택 가능)
            </label>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
              {["10s", "20s", "30s", "40s", "50s", "60s+"].map((age) => (
                <label key={age} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.market_target_age.includes(age)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setFormData({
                          ...formData,
                          market_target_age: [...formData.market_target_age, age],
                        });
                      } else {
                        setFormData({
                          ...formData,
                          market_target_age: formData.market_target_age.filter((a) => a !== age),
                        });
                      }
                    }}
                    className="mr-2"
                  />
                  <span className="text-sm">{age}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">SNS 정보</label>
            <div className="space-y-2">
              <div>
                <label className="block text-xs text-gray-600 mb-1">Instagram</label>
                <input
                  type="text"
                  value={formData.sns.instagram || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      sns: { ...formData.sns, instagram: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="@username"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">Facebook</label>
                <input
                  type="text"
                  value={formData.sns.facebook || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, sns: { ...formData.sns, facebook: e.target.value } })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="Facebook URL"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">TikTok</label>
                <input
                  type="text"
                  value={formData.sns.tiktok || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, sns: { ...formData.sns, tiktok: e.target.value } })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="@username"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 정산 정보 */}
        <div className="space-y-4">
          <h4 className="font-semibold text-dark">정산 정보</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">은행</label>
            <input
              type="text"
              value={formData.settlement_bank}
              onChange={(e) => setFormData({ ...formData, settlement_bank: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">예금주</label>
            <input
              type="text"
              value={formData.settlement_bank_account_holder}
              onChange={(e) =>
                setFormData({ ...formData, settlement_bank_account_holder: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">계좌번호</label>
            <input
              type="text"
              value={formData.settlement_bank_account_number}
              onChange={(e) =>
                setFormData({ ...formData, settlement_bank_account_number: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
        </div>

        {/* 첨부 파일 */}
        <div className="space-y-4">
          <h4 className="font-semibold text-dark">첨부 파일</h4>

          {/* 로고 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">로고</label>
            {uploadedFiles.find((f) => f.type === "logo") ? (
              <div className="flex items-center gap-2">
                <a
                  href={uploadedFiles.find((f) => f.type === "logo")?.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-600 hover:underline"
                >
                  {uploadedFiles.find((f) => f.type === "logo")?.name}
                </a>
                {canUpdate && (
                  <button
                    type="button"
                    onClick={() => handleFileDelete("logo")}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    삭제
                  </button>
                )}
              </div>
            ) : (
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file, "logo");
                }}
                disabled={uploadingFiles.logo}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            )}
            {uploadingFiles.logo && <p className="text-sm text-gray-500 mt-1">업로드 중...</p>}
          </div>

          {/* 사업자등록증 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">사업자등록증</label>
            {uploadedFiles.find((f) => f.type === "businessLicense") ? (
              <div className="flex items-center gap-2">
                <a
                  href={uploadedFiles.find((f) => f.type === "businessLicense")?.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-600 hover:underline"
                >
                  {uploadedFiles.find((f) => f.type === "businessLicense")?.name}
                </a>
                {canUpdate && (
                  <button
                    type="button"
                    onClick={() => handleFileDelete("businessLicense")}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    삭제
                  </button>
                )}
              </div>
            ) : (
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file, "businessLicense");
                }}
                disabled={uploadingFiles.businessLicense}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            )}
            {uploadingFiles.businessLicense && (
              <p className="text-sm text-gray-500 mt-1">업로드 중...</p>
            )}
          </div>

          {/* 통신판매업 신고증 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              통신판매업 신고증
            </label>
            {uploadedFiles.find((f) => f.type === "ecommerceLicense") ? (
              <div className="flex items-center gap-2">
                <a
                  href={uploadedFiles.find((f) => f.type === "ecommerceLicense")?.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-600 hover:underline"
                >
                  {uploadedFiles.find((f) => f.type === "ecommerceLicense")?.name}
                </a>
                {canUpdate && (
                  <button
                    type="button"
                    onClick={() => handleFileDelete("ecommerceLicense")}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    삭제
                  </button>
                )}
              </div>
            ) : (
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file, "ecommerceLicense");
                }}
                disabled={uploadingFiles.ecommerceLicense}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            )}
            {uploadingFiles.ecommerceLicense && (
              <p className="text-sm text-gray-500 mt-1">업로드 중...</p>
            )}
          </div>

          {/* 통장 사본 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">통장 사본</label>
            {uploadedFiles.find((f) => f.type === "bankAccount") ? (
              <div className="flex items-center gap-2">
                <a
                  href={uploadedFiles.find((f) => f.type === "bankAccount")?.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-600 hover:underline"
                >
                  {uploadedFiles.find((f) => f.type === "bankAccount")?.name}
                </a>
                {canUpdate && (
                  <button
                    type="button"
                    onClick={() => handleFileDelete("bankAccount")}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    삭제
                  </button>
                )}
              </div>
            ) : (
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file, "bankAccount");
                }}
                disabled={uploadingFiles.bankAccount}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            )}
            {uploadingFiles.bankAccount && (
              <p className="text-sm text-gray-500 mt-1">업로드 중...</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
        {!hideCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
            disabled={saving}
          >
            취소
          </button>
        )}
        {canUpdate && (
          <button
            type="submit"
            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            disabled={saving}
          >
            {saving ? (isNew ? "작성 중..." : "저장 중...") : isNew ? "작성" : "저장"}
          </button>
        )}
      </div>
    </form>
  );
}
