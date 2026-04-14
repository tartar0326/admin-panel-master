import type { SabangnetRow } from "@/app/api/markets/[id]/upload-products/route";

type ImgSlot = "_img1"|"_img2"|"_img3"|"_img4"|"_img5"|"_img6"|"_img7"|"_img8"|"_img9";

// ─── 사방넷 컬럼 → 내부 필드 매핑 ───────────────────────────────────────
const COLUMN_MAP: Record<string, keyof SabangnetRow | "_skip" | ImgSlot> = {
  사방넷상품코드: "productCode",
  상품코드: "productCode",
  채널상품코드: "productCode",
  자체상품코드: "sku",
  자사상품코드: "sku",
  SKU: "sku",
  판매자상품코드: "sku",
  상품명: "displayName",
  "상품명(한국어)": "displayName",
  브랜드명: "brand",
  브랜드: "brand",
  판매가: "displayPrice",
  틴즈판매가: "displayPrice",
  기본판매가: "displayPrice",
  판매가격: "displayPrice",
  소비자가: "displayPrice",
  TAG가: "consumerPrice",
  소비자가격: "consumerPrice",
  정가: "consumerPrice",
  할인율: "discount",
  진열상태: "isPublished",
  진열여부: "isPublished",
  판매상태: "isActive",
  판매여부: "isActive",
  "옵션제목(1)": "option1Name",
  "옵션명(1)": "option1Name",
  옵션명1: "option1Name",
  "옵션1명": "option1Name",
  "옵션제목(2)": "option2Name",
  "옵션명(2)": "option2Name",
  옵션명2: "option2Name",
  "옵션2명": "option2Name",
  "옵션값(1)": "option1Values",
  옵션값1: "option1Values",
  "옵션명목록(1)": "option1Values",
  "옵션1값": "option1Values",
  "옵션값(2)": "option2Values",
  옵션값2: "option2Values",
  "옵션명목록(2)": "option2Values",
  "옵션2값": "option2Values",
  기본재고: "stock",
  재고수량: "stock",
  재고: "stock",
  상품상세이미지: "descriptionHtml",
  상품상세: "descriptionHtml",
  상세설명: "descriptionHtml",
  상품설명: "descriptionHtml",
  상품상세내용: "descriptionHtml",
  상세페이지이미지: "descriptionHtml",
  혼용율: "material",
  소재: "material",
  재질: "material",
  세탁방법및취급시주의사항: "warrantyOptions",
  세탁방법: "warrantyOptions",
  취급주의사항: "warrantyOptions",
  "A/S정보": "warrantyOptions",
  품질보증기준: "warrantyOptions",
  "A/S보증": "warrantyOptions",
  보증기간: "warrantyOptions",
  제조사: "manufacturingCompany",
  제조업체: "manufacturingCompany",
  원산지: "manufacturingCountry",
  "원산지(제조국)": "manufacturingCountry",
  제조국: "manufacturingCountry",
  남녀구분: "genderCategory",
  성별: "genderCategory",
  시즌: "_skip",
} as const;

const IMAGE_KEYS = new Set([
  "thumbnailUrl", "_img1", "_img2", "_img3", "_img4",
  "_img5", "_img6", "_img7", "_img8", "_img9",
] as const);

const IMAGE_COL_MAP: Record<number, string> = {
  15: "thumbnailUrl", 16: "_img1", 17: "_img2", 19: "_img3", 20: "_img4",
};

function parseStatus(val: string): boolean {
  if (!val) return true;
  return ["y", "1", "진열", "판매중", "판매", "사용", "on", "true"].includes(val.trim().toLowerCase());
}

/** 사방넷 엑셀 → SabangnetRow[] */
export function parseExcelRows(raw: any[][]): SabangnetRow[] {
  if (raw.length < 2) return [];

  const headers = (raw[0] as any[]).map((h) =>
    String(h ?? "").trim().replace(/\s+/g, "")
  );

  const mappedHeaders = headers.map((h) => {
    const mapped = COLUMN_MAP[h] ?? h;
    return IMAGE_KEYS.has(mapped as any) ? "_skip" : mapped;
  });

  // 이미지 컬럼 위치 고정
  Object.entries(IMAGE_COL_MAP).forEach(([col, key]) => {
    mappedHeaders[Number(col)] = key as any;
  });

  // 가격 컬럼 위치 고정
  const COL_J = 9;  // 최종판매가
  const COL_K = 10; // 정가

  // 옵션상세명칭 중복 컬럼 처리
  let opt1ValIdx = -1, opt2ValIdx = -1;
  headers.forEach((h, i) => {
    if (h === "옵션상세명칭") {
      if (opt1ValIdx === -1) opt1ValIdx = i;
      else if (opt2ValIdx === -1) opt2ValIdx = i;
    }
  });

  return raw
    .slice(1)
    .filter((row) => row.some((cell) => cell !== undefined && cell !== ""))
    .map((rowData) => {
      const cells: Record<string, string> = {};
      mappedHeaders.forEach((key, i) => {
        if (key !== "_skip") cells[key as string] = String(rowData[i] ?? "").trim();
      });

      if (opt1ValIdx >= 0) cells.option1Values = String(rowData[opt1ValIdx] ?? "").trim();
      if (opt2ValIdx >= 0) cells.option2Values = String(rowData[opt2ValIdx] ?? "").trim();

      const jCell = String(rowData[COL_J] ?? "").trim().replace(/,/g, "");
      const kCell = String(rowData[COL_K] ?? "").trim().replace(/,/g, "");
      if (jCell !== "") cells.displayPrice = jCell;
      if (kCell !== "") cells.consumerPrice = kCell;

      const imageUrls = [
        cells._img1, cells._img2, cells._img3, cells._img4,
        cells._img5, cells._img6, cells._img7, cells._img8, cells._img9,
      ].filter(Boolean);

      const displayPriceNum = parseFloat(cells.displayPrice?.replace(/,/g, "") ?? "0") || 0;
      const consumerPriceNum = parseFloat(cells.consumerPrice?.replace(/,/g, "") ?? "0") || 0;
      const discountFromCol = parseFloat(cells.discount?.replace(/%/g, "") ?? "0") || 0;

      let discountVal = discountFromCol;
      if (consumerPriceNum > 0 && displayPriceNum > 0 && consumerPriceNum >= displayPriceNum) {
        discountVal = consumerPriceNum - displayPriceNum;
      }

      return {
        productCode: cells.productCode ?? "",
        sku: cells.sku ?? "",
        brand: cells.brand ?? "",
        displayName: cells.displayName ?? "",
        displayPrice: displayPriceNum,
        consumerPrice: consumerPriceNum,
        discount: discountVal,
        isActive: parseStatus(cells.isActive ?? ""),
        isPublished: parseStatus(cells.isPublished ?? ""),
        thumbnailUrl: cells.thumbnailUrl ?? "",
        imageUrls,
        option1Name: cells.option1Name ?? "",
        option1Values: cells.option1Values ?? "",
        option2Name: cells.option2Name ?? "",
        option2Values: cells.option2Values ?? "",
        stock: parseInt(cells.stock?.replace(/,/g, "") ?? "0") || 0,
        descriptionHtml: cells.descriptionHtml ?? "",
        material: cells.material ?? "",
        manufacturingCompany: cells.manufacturingCompany ?? "",
        manufacturingCountry: cells.manufacturingCountry ?? "",
        warrantyOptions: cells.warrantyOptions ?? "",
        genderCategory: cells.genderCategory ?? "",
      };
    });
}

/** 무센트 엑셀 → SabangnetRow[] */
export function parseMoocentExcelRows(raw: any[][]): SabangnetRow[] {
  if (raw.length < 2) return [];

  return raw
    .slice(1)
    .filter((row) => row.some((cell) => cell !== undefined && cell !== ""))
    .map((rowData) => {
      const sku = String(rowData[0] ?? "").trim();
      const displayName = String(rowData[1] ?? "").trim();
      const color = String(rowData[2] ?? "").trim();
      const size = String(rowData[3] ?? "").trim();
      const material = String(rowData[4] ?? "").trim();
      const country = String(rowData[5] ?? "").trim();
      const priceRaw = String(rowData[6] ?? "").trim().replace(/,/g, "");
      const url = String(rowData[7] ?? "").trim();

      return {
        productCode: "",
        sku,
        brand: "",
        displayName,
        displayPrice: parseFloat(priceRaw) || 0,
        consumerPrice: 0,
        discount: 0,
        isActive: true,
        isPublished: true,
        thumbnailUrl: "",
        imageUrls: [],
        option1Name: color ? "컬러" : "",
        option1Values: color,
        option2Name: size ? "사이즈" : "",
        option2Values: size,
        stock: 0,
        descriptionHtml: "",
        material,
        manufacturingCompany: "",
        manufacturingCountry: country,
        warrantyOptions: "",
        genderCategory: "",
        crawlUrl: url || "",
      };
    });
}
