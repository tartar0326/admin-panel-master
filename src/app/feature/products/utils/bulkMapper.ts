import * as XLSX from 'xlsx';
import { LocalProductFormData } from '@/app/feature/products/components/new/types';
import { DEFAULT_FORM_VALUES } from '@/app/feature/products/constants';

// 남녀구분 -> 대분류(mainCategory) 맵핑
const mainCategoryMap: Record<string, string> = {
  여성의류: 'women',
  남성의류: 'men',
  공용: 'unisex',
  기타: 'etc',
};

// 상품명 키워드 -> (중분류, 소분류) 맵핑
// TODO: DB에 저장된 실제 영문/한글 tag 이름에 맞게 조정 필요
const categoryKeywordMap: Array<{ keywords: string[]; middle: string; sub: string }> = [
  { keywords: ['니트', '스웨터'], middle: 'top', sub: 'knit' },
  { keywords: ['가디건'], middle: 'outer', sub: 'cardigan' },
  { keywords: ['원피스', '드레스'], middle: 'dress', sub: 'dress' },
  { keywords: ['셔츠', '남방'], middle: 'top', sub: 'shirt' },
  { keywords: ['블라우스'], middle: 'top', sub: 'blouse' },
  { keywords: ['티셔츠', '맨투맨', '후드'], middle: 'top', sub: 't-shirt' },
  { keywords: ['자켓', '재킷'], middle: 'outer', sub: 'jacket' },
  { keywords: ['코트'], middle: 'outer', sub: 'coat' },
  { keywords: ['스커트', '치마'], middle: 'bottom', sub: 'skirt' },
  { keywords: ['팬츠', '바지', '청바지', '슬랙스'], middle: 'bottom', sub: 'pants' },
];

export interface BulkParsedProduct {
  id: string; // 임시 식별자
  selected: boolean;
  isValid: boolean;
  errorMessages: string[];
  data: Partial<LocalProductFormData>;
  rawGender: string; // 맵핑 전 남녀구분 원본
  rawName: string; // 본래 상품명
}

export async function parseBulkExcelOrTsv(fileOrText: File | string, isVNSeller = false): Promise<BulkParsedProduct[]> {
  let workbook: XLSX.WorkBook;

  if (typeof fileOrText === 'string') {
    // 텍스트(TSV/CSV) 붙여넣기 처리
    workbook = XLSX.read(fileOrText, { type: 'string' });
  } else {
    // 엑셀 파일 업로드 처리
    const arrayBuffer = await fileOrText.arrayBuffer();
    workbook = XLSX.read(arrayBuffer, { type: 'array' });
  }

  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];

  // 헤더를 포함하여 JSON으로 변환 (헤더는 1행 기준)
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });

  const parsedProducts: BulkParsedProduct[] = rows.map((row, index) => {
    const errorMessages: string[] = [];
    
    // 1. 셀러 엑셀 포맷 매핑
    const productName = (row['상품명'] || '').toString().trim();
    const brandName = (row['브랜드명'] || '').toString().trim();
    const skuCode = (row['자체상품코드'] || row['상품코드'] || '').toString().trim();
    const manufacturer = (row['제조사'] || '').toString().trim();
    const material = (row['혼용율'] || '').toString().trim();
    const careInstructions = (row['세탁방법 및 취급시 주의사항'] || '').toString().trim();
    const origin = (row['원산지'] || row['원산지(제조국)'] || '').toString().trim();
    const season = (row['시즌'] || '').toString().trim();
    const gender = (row['남녀구분'] || '').toString().trim();
    const teenzSalePrice = Number(row['틴즈 판매가'] || 0);
    const tagPrice = Number(row['TAG가'] || 0);
    
    // 가격 및 할인 로직 계산 (TAG가 = 기본가, 틴즈 판매가 = 할인가)
    let basePrice = tagPrice > 0 ? tagPrice : teenzSalePrice;
    let finalSalePrice = teenzSalePrice > 0 ? teenzSalePrice : basePrice;
    let discountEnabled = false;
    let discountAmount = 0;
    
    if (tagPrice > teenzSalePrice && teenzSalePrice > 0) {
      discountEnabled = true;
      discountAmount = tagPrice - teenzSalePrice;
    }
    
    // 옵션 매핑 (동적 키 찾기 - 공백이나 중복 네이밍 _1 방어)
    const allKeys = Object.keys(row);
    
    const findKey = (tests: string[]) => allKeys.find(k => tests.includes(k.replace(/\s+/g, '')));
    
    const optTitle1Key = findKey(['옵션제목(1)', '옵션제목1', '옵션제목']);
    const optVals1Key = findKey(['옵션상세명칭(1)', '옵션상세명칭1', '옵션상세명칭']);
    
    const optTitle2Key = findKey(['옵션제목(2)', '옵션제목2']);
    // 옵션상세명칭이 두개 일때 두번째는 옵션상세명칭_1 형태로 파싱됨
    let optVals2Key = findKey(['옵션상세명칭_1', '옵션상세명칭(2)', '옵션상세명칭2']);
    if (!optVals2Key) {
      // 못 찾았을 경우, 옵션상세명칭이 포함된 키 중 첫번째(optVals1Key)가 아닌 것을 찾음
      optVals2Key = allKeys.find(k => k.replace(/\s+/g, '').includes('옵션상세명칭') && k !== optVals1Key);
    }
    
    const optTitle1 = optTitle1Key ? (row[optTitle1Key] || '').toString().trim() : '';
    const optVals1 = optVals1Key ? (row[optVals1Key] || '').toString().split(',').map((v: string) => v.trim()).filter(Boolean) : [];
    
    const optTitle2 = optTitle2Key ? (row[optTitle2Key] || '').toString().trim() : '';
    const optVals2 = optVals2Key ? (row[optVals2Key] || '').toString().split(',').map((v: string) => v.trim()).filter(Boolean) : [];

    // 이미지
    let mainImageUrl = (row['대표이미지'] || '').toString().trim();
    
    // 특수 케이스: 엑셀 수식("=...") 형태일 경우 자체상품코드(SKU)를 바탕으로 URL 재조립 (주로 Lowflat 벤더)
    if (mainImageUrl.startsWith('=')) {
      if (mainImageUrl.includes('bnbit01.hgodo.com') && skuCode && skuCode.length >= 3) {
        // 예: ="https://bnbit01.../main/"&"202"&MID(C2,3,1)&"/"&C2&".gif"
        const yearChar = skuCode.charAt(2); // MID(C2,3,1)은 1-based 인덱스 3이므로 0-based 인덱스 2
        mainImageUrl = `https://bnbit01.hgodo.com/lowflat/main/202${yearChar}/${skuCode}.gif`;
      } else {
        // 복잡한 수식인데 처리 불가한 경우 비워둠
        mainImageUrl = '';
      }
    }

    const subImageUrls: string[] = [];
    for (let i = 1; i <= 9; i++) {
      let url = (row[`서브이미지${i}`] || '').toString().trim();
      if (url.startsWith('=')) {
        if (url.includes('bnbit01.hgodo.com') && skuCode && skuCode.length >= 3) {
          const yearChar = skuCode.charAt(2);
          url = `https://bnbit01.hgodo.com/lowflat/main/202${yearChar}/${skuCode}_${i}.jpg`;
        } else {
          url = '';
        }
      }
      if (url) subImageUrls.push(url);
    }
    const htmlDesc = (row['상품상세이미지'] || row['상세설명'] || '').toString().trim();

    // 2. 카테고리 자동화 매핑
    let mainCategory = mainCategoryMap[gender] || '';
    let middleCategory = '';
    let subCategory = '';

    // 상품명을 분석하여 중/소분류 감지
    for (const mapping of categoryKeywordMap) {
      if (mapping.keywords.some(keyword => productName.includes(keyword))) {
        middleCategory = mapping.middle;
        subCategory = mapping.sub;
        break;
      }
    }

    // 3. 유효성 검사
    if (!productName) errorMessages.push('상품명이 누락되었습니다.');
    if (finalSalePrice <= 0) errorMessages.push('판매가가 0 혹은 누락되었습니다.');

    // 세탁방법, 시즌 등은 description 상단에 추가 (신규 필드 만들지 않음)
    let finalDescription = htmlDesc;
    const extraInfo = [];
    if (season) extraInfo.push(`<div><strong>시즌:</strong> ${season}</div>`);
    if (careInstructions) extraInfo.push(`<div><strong>취급주의:</strong> ${careInstructions}</div>`);
    
    if (extraInfo.length > 0) {
      finalDescription = `<div class="product-extra-info" style="margin-bottom: 20px; padding: 15px; background: #f9f9f9;">${extraInfo.join('')}</div>` + finalDescription;
    }

    const optionGroups: Array<{ id: string; name: string; values: Array<{ id: string; value: string }> }> = [];
    if (optTitle1 && optVals1.length > 0) {
      optionGroups.push({
        id: `og_${Date.now()}_1`,
        name: optTitle1,
        values: optVals1.map((val: string, i: number) => ({ id: `ov_${Date.now()}_1_${i}`, value: val }))
      });
    }
    if (optTitle2 && optVals2.length > 0) {
      optionGroups.push({
        id: `og_${Date.now()}_2`,
        name: optTitle2,
        values: optVals2.map((val: string, i: number) => ({ id: `ov_${Date.now()}_2_${i}`, value: val }))
      });
    }

    const optionCombinations: Array<{
      id: string;
      optionItems: string;
      finalPrice: number;
      stockQuantity: number;
      isDisplayed: boolean;
      isRepresentative: boolean;
      selected: boolean;
    }> = [];

    if (optionGroups.length > 0) {
      const generateCombinations = (groups: typeof optionGroups, currentIdx: number, currentLabels: string[]) => {
        if (currentIdx === groups.length) {
          optionCombinations.push({
            id: `oc_${Date.now()}_${optionCombinations.length}`,
            optionItems: currentLabels.join(', '),
            finalPrice: finalSalePrice,
            stockQuantity: 999, // 대량 등록 시 기본 보유 재고량
            isDisplayed: true,
            isRepresentative: optionCombinations.length === 0,
            selected: true,
          });
          return;
        }
        groups[currentIdx].values.forEach(v => {
          generateCombinations(groups, currentIdx + 1, [...currentLabels, v.value]);
        });
      };
      generateCombinations(optionGroups, 0, []);
    }

    // ProductFormData 생성
    const data: Partial<LocalProductFormData> = {
      ...(DEFAULT_FORM_VALUES as unknown as Partial<LocalProductFormData>),
      name: isVNSeller ? productName : '',
      nameKR: !isVNSeller ? productName : '',
      brand: brandName,
      sku: skuCode,
      manufacturer: manufacturer,
      material: material,
      countryOfOrigin: origin,
      price: basePrice, // TAG가 (기본 판매가)
      consumerPrice: tagPrice, // 소비자가(TAG가)
      salePrice: finalSalePrice, // 틴즈 판매가 (할인 적용 최종가)
      discountEnabled,
      discountType: 'amount',
      discountAmount,
      optionType: optionGroups.length > 0 ? 'option_product' : 'single_product',
      optionGroups,
      optionCombinations,
      mainImageUrl,
      detailImageUrls: subImageUrls,
      description: finalDescription,
      mainCategory,
      middleCategory,
      subCategory,
      category: subCategory || middleCategory || mainCategory, // 최하위 카테고리 선택
    };

    return {
      id: `bulk_${Date.now()}_${index}`,
      selected: errorMessages.length === 0,
      isValid: errorMessages.length === 0,
      errorMessages,
      data,
      rawGender: gender,
      rawName: productName
    };
  });

  return parsedProducts;
}
