"use client";

import { useEffect, useState } from "react";
import { useResourcePermissions } from "@/lib/auth";
import { getAllBanners } from "./queries";
import {
  createBanner,
  updateBanner,
  deleteBanner,
  toggleBannerStatus,
  updateBannerOrder,
  updateBannerOrders,
  uploadBannerImage,
} from "./actions";

interface Banner {
  id: string;
  title: string;
  image_url: string;
  link_url?: string | null;
  display_order: number;
  is_active: boolean;
  description?: string | null;
  country?: string | null;
  category?: "FASHION" | "BEAUTY" | null; // <- 추가할 부분
  created_at: string;
  updated_at: string;
}

type CountryFilter = "ALL" | "KR" | "VN";
type CategoryFilter = "ALL" | "FASHION" | "BEAUTY"; // <- 추가할 부분

export default function AppsPage() {
  const { canCreate, canUpdate, canDelete } = useResourcePermissions("apps");
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [uploading, setUploading] = useState(false);
  const [countryFilter, setCountryFilter] = useState<CountryFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL"); // <- 추가할 부분

  // 폼 상태
  const [formData, setFormData] = useState({
    title: "",
    image_url: "",
    link_url: "",
    description: "",
    display_order: 0,
    is_active: true,
    country: "" as string, // 빈 문자열 = 전체 (null)
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");

  useEffect(() => {
    fetchBanners();
  }, []);

  const fetchBanners = async () => {
    setLoading(true);
    try {
      const data = await getAllBanners();
      if (Array.isArray(data) && data.length > 0) {
        const validBanners = data.filter((banner: any) => {
          const hasId = banner && banner.id;
          const hasImageUrl = banner && banner.image_url && banner.image_url.trim() !== "";
          return hasId && hasImageUrl;
        });
        setBanners(validBanners as Banner[]);
      } else if (Array.isArray(data)) {
        setBanners([]);
      } else {
        setBanners([]);
      }
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("배너 목록 조회 실패:", error);
      }
      setBanners([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (banner?: Banner) => {
    if (banner) {
      setEditingBanner(banner);
      setFormData({
        title: banner.title,
        image_url: banner.image_url,
        link_url: banner.link_url || "",
        description: banner.description || "",
        display_order: banner.display_order,
        is_active: banner.is_active,
        country: banner.country || "",
      });
      setImagePreview(banner.image_url);
      setImageFile(null);
    } else {
      setEditingBanner(null);
      setFormData({
        title: "",
        image_url: "",
        link_url: "",
        description: "",
        display_order: banners.length + 1,
        is_active: true,
        country: "",
      });
      setImagePreview("");
      setImageFile(null);
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingBanner(null);
    setFormData({
      title: "",
      image_url: "",
      link_url: "",
      description: "",
      display_order: 0,
      is_active: true,
      country: "",
    });
    setImagePreview("");
    setImageFile(null);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        // 이미지를 1:1 비율로 크롭
        const croppedFile = await cropImageToSquare(file);
        setImageFile(croppedFile);

        const reader = new FileReader();
        reader.onloadend = () => {
          setImagePreview(reader.result as string);
        };
        reader.readAsDataURL(croppedFile);
      } catch (error) {
        console.error("이미지 처리 오류:", error);
        alert("이미지 처리 중 오류가 발생했습니다.");
      }
    }
  };

  // 이미지를 1:1 비율로 크롭하고 WebP로 최적화하는 함수
  const cropImageToSquare = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");

          if (!ctx) {
            reject(new Error("Canvas context를 가져올 수 없습니다."));
            return;
          }

          // 1:1 비율로 크롭 (짧은 변 기준)
          const size = Math.min(img.width, img.height);

          // 최대 크기 제한 (너무 큰 이미지 최적화)
          const maxSize = 1200;
          const outputSize = Math.min(size, maxSize);

          canvas.width = outputSize;
          canvas.height = outputSize;

          // 중앙에서 크롭
          const x = (img.width - size) / 2;
          const y = (img.height - size) / 2;

          ctx.drawImage(img, x, y, size, size, 0, 0, outputSize, outputSize);

          // WebP 형식으로 변환 (품질 85%)
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("이미지 변환에 실패했습니다."));
                return;
              }

              // 파일명을 .webp 확장자로 변경
              const fileName = file.name.replace(/\.[^/.]+$/, "");
              const optimizedFile = new File([blob], `${fileName}.webp`, {
                type: "image/webp",
              });

              resolve(optimizedFile);
            },
            "image/webp",
            0.85 // WebP 품질 설정 (0.85 = 85%)
          );
        };
        img.onerror = () => reject(new Error("이미지를 로드할 수 없습니다."));
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error("파일을 읽을 수 없습니다."));
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);

    try {
      let imageUrl = formData.image_url;

      // 새 이미지가 업로드된 경우
      if (imageFile) {
        // FormData를 사용하여 파일 전달
        const formData = new FormData();
        formData.append("file", imageFile);

        const uploadResult = await uploadBannerImage(formData);
        if (!uploadResult.success) {
          alert(`이미지 업로드 실패: ${uploadResult.error}`);
          setUploading(false);
          return;
        }
        imageUrl = uploadResult.url!;
      }

      const bannerData = {
        ...formData,
        image_url: imageUrl,
        country: formData.country || null, // 빈 문자열은 null로 변환
      };

      if (editingBanner) {
        // 기존 배너 수정
        const result = await updateBanner(editingBanner.id, bannerData);
        if (result.success) {
          alert("배너가 수정되었습니다.");
          handleCloseModal();
          fetchBanners();
        } else {
          alert(`배너 수정 실패: ${result.error}`);
        }
      } else {
        // 새 배너 생성
        const result = await createBanner(bannerData);
        if (result.success) {
          alert("배너가 생성되었습니다.");
          handleCloseModal();
          fetchBanners();
        } else {
          alert(`배너 생성 실패: ${result.error}`);
        }
      }
    } catch (error: any) {
      alert(`오류 발생: ${error.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (banner: Banner) => {
    if (!confirm(`정말로 "${banner.title}" 배너를 삭제하시겠습니까?`)) {
      return;
    }

    const result = await deleteBanner(banner.id, banner.image_url);
    if (result.success) {
      alert("배너가 삭제되었습니다.");
      fetchBanners();
    } else {
      alert(`삭제 실패: ${result.error}`);
    }
  };

  const handleToggleStatus = async (banner: Banner) => {
    const result = await toggleBannerStatus(banner.id, !banner.is_active);
    if (result.success) {
      fetchBanners();
    } else {
      alert(`상태 변경 실패: ${result.error}`);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;

    const banner = banners[index];
    const prevBanner = banners[index - 1];

    const result = await updateBannerOrders([
      { id: banner.id, display_order: prevBanner.display_order },
      { id: prevBanner.id, display_order: banner.display_order },
    ]);

    if (result.success) {
      fetchBanners();
    } else {
      alert(`순서 변경 실패: ${result.error}`);
    }
  };

  const handleMoveDown = async (index: number) => {
    if (index === banners.length - 1) return;

    const banner = banners[index];
    const nextBanner = banners[index + 1];

    const result = await updateBannerOrders([
      { id: banner.id, display_order: nextBanner.display_order },
      { id: nextBanner.id, display_order: banner.display_order },
    ]);

    if (result.success) {
      fetchBanners();
    } else {
      alert(`순서 변경 실패: ${result.error}`);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-dark">메인 배너 관리</h1>
          <p className="text-sm text-gray-500 mt-1">앱 메인 화면에 표시되는 배너를 관리합니다.</p>
        </div>
        {canCreate && (
          <button
            onClick={() => handleOpenModal()}
            className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            배너 추가
          </button>
        )}
      </div>

      {/* 필터 탭 - 2단계 구조 */}
      <div className="space-y-3">
        {/* 1단계: 국가 필터 (필수) */}
        <div className="bg-white rounded-lg p-2 shadow-sm border border-gray-200">
          <div className="text-xs text-gray-500 mb-2 px-2">국가 선택</div>
          <div className="flex gap-2">
            <button
              onClick={() => setCountryFilter("ALL")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                countryFilter === "ALL"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🌍 전체
            </button>
            <button
              onClick={() => setCountryFilter("KR")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                countryFilter === "KR"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🇰🇷 한국
            </button>
            <button
              onClick={() => setCountryFilter("VN")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                countryFilter === "VN"
                  ? "bg-red-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              🇻🇳 베트남
            </button>
          </div>
        </div>

        {/* 2단계: 카테고리 필터 (선택적) */}
        <div className="bg-white rounded-lg p-2 shadow-sm border border-gray-200">
          <div className="text-xs text-gray-500 mb-2 px-2">카테고리 필터 (더블클릭으로 해제)</div>
          <div className="flex gap-2">
            <button
              onClick={() => setCategoryFilter(categoryFilter === "FASHION" ? "ALL" : "FASHION")}
              onDoubleClick={() => setCategoryFilter("ALL")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                categoryFilter === "FASHION"
                  ? "bg-pink-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              👗 패션
            </button>
            <button
              onClick={() => setCategoryFilter(categoryFilter === "BEAUTY" ? "ALL" : "BEAUTY")}
              onDoubleClick={() => setCategoryFilter("ALL")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                categoryFilter === "BEAUTY"
                  ? "bg-purple-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              💄 뷰티
            </button>
          </div>
        </div>
      </div>

      {/* 배너 목록 */}
      {(() => {
        // 국가 필터 적용
        let filteredBanners = countryFilter === "ALL" ? banners : banners.filter((b) => b.country === countryFilter);
        
        // 카테고리 필터 적용 <- 추가할 부분
        if (categoryFilter !== "ALL") {
          filteredBanners = filteredBanners.filter((b) => b.category === categoryFilter);
        }

        return filteredBanners.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <svg
              className="w-16 h-16 text-gray-400 mx-auto mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <p className="text-gray-500 mb-4">등록된 배너가 없습니다.</p>
            <p className="text-xs text-gray-400 mb-4">배너 개수: {banners.length}</p>
            {canCreate && (
              <button
                onClick={() => handleOpenModal()}
                className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                첫 배너 추가하기
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm text-gray-500">
              {(() => {
                let filterText = "";
                
                // 국가 필터 텍스트
                if (countryFilter === "ALL") {
                  filterText = "전체";
                } else {
                  filterText = countryFilter === "KR" ? "한국" : "베트남";
                }
                
                // 카테고리 필터 텍스트 <- 추가할 부분
                if (categoryFilter !== "ALL") {
                  const categoryText = categoryFilter === "FASHION" ? "패션" : "뷰티";
                  filterText += ` > ${categoryText}`;
                }
                
                return `${filterText} 배너 ${filteredBanners.length}개`;
              })()}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {filteredBanners.map((banner, index) => (
                <div
                  key={banner.id}
                  className={`bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden transition-all hover:shadow-md ${
                    !banner.is_active ? "opacity-60" : ""
                  }`}
                >
                  {/* 배너 이미지 */}
                  <div className="relative aspect-square bg-gray-100">
                    <img
                      src={banner.image_url}
                      alt={banner.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 right-1">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${
                          banner.is_active ? "bg-green-500 text-white" : "bg-gray-500 text-white"
                        }`}
                      >
                        {banner.is_active ? "ON" : "OFF"}
                      </span>
                    </div>
                    <div className="absolute top-1 left-1 flex gap-1 flex-wrap max-w-[calc(100%-2rem)]">
                      <span className="inline-flex items-center justify-center w-6 h-6 bg-dark text-white rounded-full text-xs font-bold">
                        {banner.display_order}
                      </span>
                      {banner.country && (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${
                            banner.country === "KR"
                              ? "bg-blue-500 text-white"
                              : "bg-red-500 text-white"
                          }`}
                        >
                          {banner.country === "KR" ? "🇰🇷" : "🇻🇳"}
                        </span>
                      )}
                      {!banner.country && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-gray-500 text-white">
                          🌍
                        </span>
                      )}
                      {/* 카테고리 뱃지 <- 추가할 부분 */}
                      {banner.category && (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium ${
                            banner.category === "FASHION"
                              ? "bg-pink-500 text-white"
                              : "bg-purple-500 text-white"
                          }`}
                        >
                          {banner.category === "FASHION" ? "👗" : "💄"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 배너 정보 */}
                  <div className="p-2">
                    <h3 className="font-medium text-dark text-xs mb-1 line-clamp-1">
                      {banner.title}
                    </h3>

                    {/* 액션 버튼 */}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {canUpdate && (
                        <button
                          onClick={() => handleToggleStatus(banner)}
                          className={`flex-1 px-2 py-1 rounded text-xs transition-colors ${
                            banner.is_active
                              ? "bg-orange-50 text-orange-600 hover:bg-orange-100"
                              : "bg-green-50 text-green-600 hover:bg-green-100"
                          }`}
                          title={banner.is_active ? "비활성화" : "활성화"}
                        >
                          {banner.is_active ? "OFF" : "ON"}
                        </button>
                      )}
                      {canUpdate && (
                        <button
                          onClick={() => handleOpenModal(banner)}
                          className="flex-1 px-2 py-1 rounded text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                          title="수정"
                        >
                          수정
                        </button>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => handleDelete(banner)}
                          className="flex-1 px-2 py-1 rounded text-xs bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                          title="삭제"
                        >
                          삭제
                        </button>
                      )}
                    </div>

                    {/* 순서 변경 버튼 */}
                    {canUpdate && (
                      <div className="mt-1 flex gap-1">
                        <button
                          onClick={() => handleMoveUp(index)}
                          disabled={index === 0}
                          className="flex-1 px-2 py-1 rounded text-xs bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="위로 이동"
                        >
                          ↑
                        </button>
                        <button
                          onClick={() => handleMoveDown(index)}
                          disabled={index === banners.length - 1}
                          className="flex-1 px-2 py-1 rounded text-xs bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="아래로 이동"
                        >
                          ↓
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* 모달 */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            {/* 모달 헤더 */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-primary/5 to-primary/10">
              <div>
                <h2 className="text-xl font-bold text-dark">
                  {editingBanner ? "배너 수정" : "배너 추가"}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {editingBanner ? "배너 정보를 수정합니다" : "새로운 배너를 등록합니다"}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full p-2 transition-colors"
                title="닫기"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* 모달 본문 */}
            <div className="overflow-y-auto flex-1 px-6 py-4">
              <form id="banner-form" onSubmit={handleSubmit} className="space-y-5">
                {/* 이미지 미리보기 및 업로드 */}
                <div className="bg-gray-50 rounded-lg p-4 border-2 border-dashed border-gray-300">
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    배너 이미지 <span className="text-red-500">*</span>
                  </label>
                  {imagePreview ? (
                    <div className="mb-4">
                      <div className="relative aspect-square w-full max-w-[200px] mx-auto">
                        <img
                          src={imagePreview}
                          alt="미리보기"
                          className="w-full h-full object-cover rounded-lg border-2 border-gray-300 shadow-md"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setImagePreview("");
                            setImageFile(null);
                          }}
                          className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1.5 hover:bg-red-600 transition-colors"
                          title="이미지 제거"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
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
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <p className="text-sm text-gray-500 mb-2">이미지를 선택하세요</p>
                      <p className="text-xs text-gray-400">1:1 비율로 자동 크롭됩니다</p>
                    </div>
                  )}
                  <label className="block">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      required={!editingBanner || !formData.image_url}
                      className="hidden"
                    />
                    <div className="cursor-pointer w-full px-4 py-3 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-center text-sm font-medium text-gray-700">
                      {imagePreview ? "이미지 변경" : "이미지 선택"}
                    </div>
                  </label>
                </div>

                {/* 제목 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    배너 제목 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                    placeholder="배너 제목을 입력하세요"
                  />
                </div>

                {/* 설명 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">설명</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition-colors resize-none"
                    placeholder="배너 설명을 입력하세요 (선택사항)"
                  />
                </div>

                {/* 링크 URL */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">링크 URL</label>
                  <input
                    type="url"
                    value={formData.link_url}
                    onChange={(e) => setFormData({ ...formData, link_url: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                    placeholder="https://example.com (선택사항)"
                  />
                  <p className="text-xs text-gray-500 mt-1.5">
                    배너 클릭 시 이동할 URL을 입력하세요.
                  </p>
                </div>

                {/* 대상 국가 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    대상 국가 <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, country: "" })}
                      className={`flex-1 px-4 py-2.5 rounded-lg border-2 transition-colors flex items-center justify-center gap-2 ${
                        formData.country === ""
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      🌍 전체
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, country: "KR" })}
                      className={`flex-1 px-4 py-2.5 rounded-lg border-2 transition-colors flex items-center justify-center gap-2 ${
                        formData.country === "KR"
                          ? "border-blue-600 bg-blue-50 text-blue-600"
                          : "border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      🇰🇷 한국
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, country: "VN" })}
                      className={`flex-1 px-4 py-2.5 rounded-lg border-2 transition-colors flex items-center justify-center gap-2 ${
                        formData.country === "VN"
                          ? "border-red-600 bg-red-50 text-red-600"
                          : "border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      🇻🇳 베트남
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1.5">
                    배너가 표시될 국가를 선택하세요. 전체를 선택하면 모든 국가에 표시됩니다.
                  </p>
                </div>

                {/* 카테고리 선택 (UI만 - 빈 껍데기) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    카테고리 <span className="text-xs text-gray-400">(준비 중)</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {/* 빈 껍데기 */}}
                      className="flex-1 px-4 py-2.5 rounded-lg border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                    >
                      선택 안함
                    </button>
                    <button
                      type="button"
                      onClick={() => {/* 빈 껍데기 */}}
                      className="flex-1 px-4 py-2.5 rounded-lg border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                    >
                      👗 패션
                    </button>
                    <button
                      type="button"
                      onClick={() => {/* 빈 껍데기 */}}
                      className="flex-1 px-4 py-2.5 rounded-lg border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                    >
                      💄 뷰티
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1.5">
                    배너의 카테고리를 선택하세요. (백엔드 준비 후 연동 예정)
                  </p>
                </div>

                {/* 표시 순서 및 활성화 상태 */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      표시 순서
                    </label>
                    <input
                      type="number"
                      value={formData.display_order}
                      onChange={(e) =>
                        setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })
                      }
                      min={1}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
                    />
                    <p className="text-xs text-gray-500 mt-1.5">숫자가 작을수록 앞에 표시</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">상태</label>
                    <div className="flex items-center h-[42px]">
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.is_active}
                          onChange={(e) =>
                            setFormData({ ...formData, is_active: e.target.checked })
                          }
                          className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary"
                        />
                        <span className="ml-2 text-sm text-gray-700">
                          {formData.is_active ? "활성화" : "비활성화"}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            {/* 모달 푸터 */}
            <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex gap-3">
              <button
                type="button"
                onClick={handleCloseModal}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-white transition-colors font-medium"
              >
                취소
              </button>
              <button
                type="submit"
                form="banner-form"
                disabled={uploading}
                className="flex-1 px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-sm"
              >
                {uploading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    처리 중...
                  </span>
                ) : editingBanner ? (
                  "수정하기"
                ) : (
                  "등록하기"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
