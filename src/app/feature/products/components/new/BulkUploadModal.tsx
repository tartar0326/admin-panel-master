import React, { useState, useRef } from 'react';
import { BulkParsedProduct, parseBulkExcelOrTsv } from '@/app/feature/products/utils/bulkMapper';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { toast } from '@/utils/toast';

interface BulkUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegisterSelected: (products: BulkParsedProduct[]) => Promise<Array<{ id: string; error: string }>>;
  isVNSeller: boolean;
  progressText?: string;
}

export const BulkUploadModal: React.FC<BulkUploadModalProps> = ({
  isOpen,
  onClose,
  onRegisterSelected,
  isVNSeller,
  progressText = '',
}) => {
  const { t } = useSafeTranslation('products');
  const [inputText, setInputText] = useState('');
  const [parsedProducts, setParsedProducts] = useState<BulkParsedProduct[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // 텍스트/파일 파싱 핸들러
  const handleParseText = async () => {
    if (!inputText.trim()) {
      toast.error('TSV 텍스트를 붙여넣어주세요.');
      return;
    }
    setIsParsing(true);
    try {
      const result = await parseBulkExcelOrTsv(inputText, isVNSeller);
      setParsedProducts(result);
      if (result.length > 0) {
        toast.success(`${result.length}개의 상품을 파싱했습니다.`);
      } else {
        toast.error('파싱된 데이터가 없습니다.');
      }
    } catch (e) {
      console.error(e);
      toast.error('데이터 파싱 중 오류가 발생했습니다.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    try {
      const result = await parseBulkExcelOrTsv(file, isVNSeller);
      setParsedProducts(result);
      if (result.length > 0) {
        toast.success(`${result.length}개의 상품을 파싱했습니다.`);
      } else {
        toast.error('파싱된 데이터가 없습니다.');
      }
    } catch (err) {
      console.error(err);
      toast.error('엑셀 파일 파싱 중 오류가 발생했습니다.');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleSelect = (id: string) => {
    setParsedProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p))
    );
  };

  const toggleSelectAll = (checked: boolean) => {
    setParsedProducts((prev) => prev.map((p) => ({ ...p, selected: checked })));
  };

  const handleSubmit = async () => {
    const selected = parsedProducts.filter((p) => p.selected && p.isValid);
    if (selected.length === 0) {
      toast.error('등록할 유효한 상품을 1개 이상 선택해주세요.');
      return;
    }

    setIsRegistering(true);
    try {
      const failedItems = await onRegisterSelected(selected);
      
      if (failedItems.length === 0) {
        alert(`대량 등록 완료!\n성공: ${selected.length}건`);
        window.location.href = '/products/list?success=true';
      } else {
        const successCount = selected.length - failedItems.length;
        alert(`일부 상품 등록 실패\n성공: ${successCount}건\n실패: ${failedItems.length}건`);
        
        setParsedProducts((prev) => 
          prev.map((p) => {
            const failInfo = failedItems.find((f) => f.id === p.id);
            if (failInfo) {
              // 오류 메시지는 갱신하되, 재시도가 가능하도록 isValid는 기존(true) 상태를 유지합니다.
              return { ...p, isValid: true, errorMessages: [failInfo.error], selected: true };
            }
            if (selected.some((s) => s.id === p.id)) {
              return { ...p, selected: false };
            }
            return p;
          }).filter((p) => {
            return !selected.some((s) => s.id === p.id) || failedItems.some((f) => f.id === p.id);
          })
        );
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const allSelected = parsedProducts.length > 0 && parsedProducts.every((p) => p.selected);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-xl shadow-xl w-11/12 max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* 헤더 */}
        <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
          <h2 className="text-xl font-bold flex items-center gap-2">
            📊 엑셀/TSV 대량 등록
          </h2>
          <button onClick={onClose} disabled={isRegistering} className="text-gray-500 hover:text-gray-700 font-bold text-xl disabled:opacity-50">&times;</button>
        </div>

        {/* 바디 */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* 업로드 & 붙여넣기 영역 */}
          <div className="flex flex-col md:flex-row gap-6">
            <div className="flex-1 space-y-2">
              <label className="block text-sm font-semibold">엑셀 파일 업로드 (.xlsx, .csv)</label>
              <input 
                type="file" 
                accept=".xlsx, .xls, .csv" 
                ref={fileInputRef}
                onChange={handleFileUpload}
                disabled={isRegistering}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50"
              />
            </div>
            <div className="flex items-center justify-center font-bold text-gray-400">OR</div>
            <div className="flex-1 space-y-2 hidden md:block">
               <label className="block text-sm font-semibold">TSV 텍스트 붙여넣기 (스프레드시트에서 복사)</label>
               <textarea 
                 value={inputText}
                 disabled={isRegistering}
                 onChange={(e) => setInputText(e.target.value)}
                 className="w-full h-24 p-2 border rounded resize-none focus:ring focus:ring-blue-100 disabled:opacity-50"
                 placeholder="상품명\t브랜드\t..."
               />
               <button 
                 onClick={handleParseText} 
                 disabled={isParsing || isRegistering || !inputText.trim()}
                 className="mt-2 w-full py-2 bg-gray-800 text-white rounded font-semibold disabled:bg-gray-400"
               >
                 {isParsing ? '분석 중...' : '텍스트 분석하기'}
               </button>
            </div>
          </div>

          {/* 파싱 결과 테이블 */}
          {parsedProducts.length > 0 && (
            <div className="border rounded-lg overflow-hidden flex flex-col max-h-[500px]">
              <div className="bg-gray-100 px-4 py-2 flex justify-between items-center border-b">
                <span className="font-semibold text-sm">파싱된 상품 목록 ({parsedProducts.length}개)</span>
                <span className="text-xs text-gray-500">선택됨: {parsedProducts.filter(p => p.selected).length}개</span>
              </div>
              
              <div className="overflow-auto flex-1 bg-white">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-50 sticky top-0 shadow-sm z-10">
                    <tr>
                      <th className="px-4 py-3 w-10 text-center">
                        <input 
                          type="checkbox" 
                          checked={allSelected} 
                          disabled={isRegistering}
                          onChange={(e) => toggleSelectAll(e.target.checked)} 
                        />
                      </th>
                      <th className="px-4 py-3">상태</th>
                      <th className="px-4 py-3">상품명 (원본)</th>
                      <th className="px-4 py-3">자체상품코드(SKU)</th>
                      <th className="px-4 py-3">자동 추출 카테고리</th>
                      <th className="px-4 py-3">추가 정보</th>
                      <th className="px-4 py-3">판매가</th>
                      <th className="px-4 py-3">에러(있는 경우)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedProducts.map((p) => (
                      <tr 
                        key={p.id} 
                        className={`border-b hover:bg-gray-50 ${!p.isValid ? 'bg-red-50' : ''}`}
                      >
                        <td className="px-4 py-3 text-center">
                          <input 
                            type="checkbox" 
                            checked={p.selected} 
                            disabled={!p.isValid || isRegistering}
                            onChange={() => toggleSelect(p.id)} 
                          />
                        </td>
                        <td className="px-4 py-3">
                          {p.isValid ? (
                            <span className="text-green-600 bg-green-100 px-2 py-1 rounded text-xs font-bold">정상</span>
                          ) : (
                            <span className="text-red-600 bg-red-100 px-2 py-1 rounded text-xs font-bold">오류</span>
                          )}
                        </td>
                        <td className="px-4 py-3 max-w-[200px] truncate" title={p.rawName}>
                          {p.rawName || '(없음)'}
                        </td>
                        <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                          {p.data.sku || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mr-1">
                            {p.data.mainCategory || '?'}
                          </span>
                          <span className="inline-block bg-gray-100 text-gray-800 text-xs px-2 py-1 rounded mr-1">
                            {p.data.middleCategory || '?'}
                          </span>
                          {p.data.subCategory && (
                            <span className="inline-block bg-gray-100 text-gray-800 text-xs px-2 py-1 rounded">
                              {p.data.subCategory}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500 space-y-1">
                          {p.data.optionGroups && p.data.optionGroups.length > 0 && <div className="text-blue-600">✓ 옵션: {p.data.optionGroups.length}개 그룹</div>}
                          {p.data.manufacturer && <div>제조사: {p.data.manufacturer}</div>}
                          {p.data.material && <div>혼용율: {p.data.material}</div>}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {p.data.salePrice?.toLocaleString()}원
                        </td>
                        <td className="px-4 py-3 text-red-500 text-xs">
                          {p.errorMessages.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* 하단 버튼 */}
        <div className="px-6 py-4 bg-gray-50 border-t flex items-center justify-between">
          <div className="text-sm font-semibold text-blue-600 max-w-lg truncate">
            {isRegistering && (progressText || '등록 진행 중...')}
          </div>
          <div className="flex justify-end gap-3">
            <button 
              type="button" 
              onClick={onClose}
              disabled={isRegistering}
              className="px-5 py-2 text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-100 font-medium disabled:opacity-50"
            >
              취소 / 닫기
            </button>
            <button 
              type="button" 
              onClick={handleSubmit}
              disabled={isRegistering || parsedProducts.length === 0 || parsedProducts.filter(p => p.selected && p.isValid).length === 0}
              className="px-5 py-2 text-white bg-blue-600 rounded hover:bg-blue-700 font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isRegistering 
                ? '등록 진행 중...' 
                : parsedProducts.some(p => !p.isValid && p.errorMessages.length > 0)
                  ? `🔄 선택 상품 우선 재시도 (${parsedProducts.filter(p => p.selected && p.isValid).length}개)`
                  : `✅ 선택 상품 일괄 등록 (${parsedProducts.filter(p => p.selected && p.isValid).length}개)`
              }
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
