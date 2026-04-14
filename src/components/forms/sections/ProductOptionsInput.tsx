'use client';

import React, { useState, useEffect, useCallback } from 'react';

// Re-export from shared types
export type { OptionGroup, OptionCombination } from '@/app/feature/products/components/shared/types';
import type { OptionGroup, OptionCombination } from '@/app/feature/products/components/shared/types';

interface ProductOptionsInputProps {
  onOptionCombinationsChange: (optionCombinations: OptionCombination[]) => void;
  onOptionGroupsChange: (optionGroups: OptionGroup[]) => void;
  initValue: {
    optionGroups: OptionGroup[];
    optionCombinations: OptionCombination[];
  };
  basePrice: number;
  isVNProduct?: boolean;
  isVNSeller?: boolean;
}

function generateCombinations(groups: OptionGroup[]): string[][] {
  if (groups.length === 0) return [];
  const result: string[][] = [];
  const recurse = (idx: number, current: string[]) => {
    if (idx === groups.length) {
      result.push([...current]);
      return;
    }
    for (const v of groups[idx].values) {
      recurse(idx + 1, [...current, v.value]);
    }
  };
  recurse(0, []);
  return result;
}

export const ProductOptionsInput: React.FC<ProductOptionsInputProps> = ({
  onOptionCombinationsChange,
  onOptionGroupsChange,
  initValue,
  basePrice,
  isVNProduct: _isVNProduct,
  isVNSeller: _isVNSeller,
}) => {
  const [optionGroups, setOptionGroups] = useState<OptionGroup[]>(initValue.optionGroups || []);
  const [combinations, setCombinations] = useState<OptionCombination[]>(initValue.optionCombinations || []);
  const [newGroupName, setNewGroupName] = useState('');

  // Sync from parent when initValue changes
  useEffect(() => {
    setOptionGroups(initValue.optionGroups || []);
    setCombinations(initValue.optionCombinations || []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(initValue)]);

  const rebuildCombinations = useCallback(
    (groups: OptionGroup[], existingCombos: OptionCombination[]) => {
      const rawCombos = generateCombinations(groups);
      if (rawCombos.length === 0) {
        setCombinations([]);
        onOptionCombinationsChange([]);
        return;
      }

      const existingMap = new Map(existingCombos.map((c) => [c.optionItems, c]));

      const newCombos: OptionCombination[] = rawCombos.map((labels, i) => {
        const key = labels.join(', ');
        const existing = existingMap.get(key);
        return (
          existing || {
            id: `oc_${Date.now()}_${i}`,
            optionItems: key,
            finalPrice: basePrice,
            stockQuantity: 0,
            isDisplayed: true,
            isRepresentative: i === 0,
            selected: true,
          }
        );
      });

      setCombinations(newCombos);
      onOptionCombinationsChange(newCombos);
    },
    [basePrice, onOptionCombinationsChange]
  );

  const handleAddGroup = () => {
    if (!newGroupName.trim()) return;
    const newGroup: OptionGroup = {
      id: `og_${Date.now()}`,
      name: newGroupName.trim(),
      values: [],
    };
    const updated = [...optionGroups, newGroup];
    setOptionGroups(updated);
    onOptionGroupsChange(updated);
    setNewGroupName('');
    rebuildCombinations(updated, combinations);
  };

  const handleRemoveGroup = (groupId: string) => {
    const updated = optionGroups.filter((g) => g.id !== groupId);
    setOptionGroups(updated);
    onOptionGroupsChange(updated);
    rebuildCombinations(updated, combinations);
  };

  const handleAddValue = (groupId: string, value: string) => {
    if (!value.trim()) return;
    const updated = optionGroups.map((g) => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        values: [...g.values, { id: `ov_${Date.now()}`, value: value.trim() }],
      };
    });
    setOptionGroups(updated);
    onOptionGroupsChange(updated);
    rebuildCombinations(updated, combinations);
  };

  const handleRemoveValue = (groupId: string, valueId: string) => {
    const updated = optionGroups.map((g) => {
      if (g.id !== groupId) return g;
      return { ...g, values: g.values.filter((v) => v.id !== valueId) };
    });
    setOptionGroups(updated);
    onOptionGroupsChange(updated);
    rebuildCombinations(updated, combinations);
  };

  const handleComboChange = (
    id: string,
    field: keyof OptionCombination,
    value: string | number | boolean
  ) => {
    const updated = combinations.map((c) => (c.id === id ? { ...c, [field]: value } : c));
    setCombinations(updated);
    onOptionCombinationsChange(updated);
  };

  return (
    <div className="space-y-6">
      {/* 옵션 그룹 추가 */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">옵션 그룹 추가</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddGroup();
              }
            }}
            placeholder="예: 색상, 사이즈"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <button
            type="button"
            onClick={handleAddGroup}
            disabled={!newGroupName.trim()}
            className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            추가
          </button>
        </div>
      </div>

      {/* 옵션 그룹 목록 */}
      {optionGroups.map((group) => (
        <OptionGroupEditor
          key={group.id}
          group={group}
          onAddValue={handleAddValue}
          onRemoveValue={handleRemoveValue}
          onRemoveGroup={handleRemoveGroup}
        />
      ))}

      {/* 옵션 조합 테이블 */}
      {combinations.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            옵션 조합 ({combinations.length}개)
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-600">옵션</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600 w-32">판매가</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600 w-24">재고</th>
                  <th className="px-3 py-2 text-center font-medium text-gray-600 w-20">진열</th>
                </tr>
              </thead>
              <tbody>
                {combinations.map((combo) => (
                  <tr key={combo.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-3 py-2 text-gray-800">{combo.optionItems}</td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        value={combo.finalPrice}
                        onChange={(e) =>
                          handleComboChange(combo.id, 'finalPrice', Number(e.target.value))
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-right text-sm"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        value={combo.stockQuantity}
                        onChange={(e) =>
                          handleComboChange(combo.id, 'stockQuantity', Number(e.target.value))
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-right text-sm"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={combo.isDisplayed}
                        onChange={(e) =>
                          handleComboChange(combo.id, 'isDisplayed', e.target.checked)
                        }
                        className="w-4 h-4 text-blue-600"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

interface OptionGroupEditorProps {
  group: OptionGroup;
  onAddValue: (groupId: string, value: string) => void;
  onRemoveValue: (groupId: string, valueId: string) => void;
  onRemoveGroup: (groupId: string) => void;
}

const OptionGroupEditor: React.FC<OptionGroupEditorProps> = ({
  group,
  onAddValue,
  onRemoveValue,
  onRemoveGroup,
}) => {
  const [inputValue, setInputValue] = useState('');

  const handleAdd = () => {
    if (!inputValue.trim()) return;
    onAddValue(group.id, inputValue);
    setInputValue('');
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-medium text-gray-800">{group.name}</span>
        <button
          type="button"
          onClick={() => onRemoveGroup(group.id)}
          className="text-red-500 hover:text-red-700 text-sm"
        >
          그룹 삭제
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {group.values.map((v) => (
          <span
            key={v.id}
            className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-800 text-sm rounded-full border border-blue-200"
          >
            {v.value}
            <button
              type="button"
              onClick={() => onRemoveValue(group.id, v.id)}
              className="text-blue-400 hover:text-blue-700 ml-1"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={`${group.name} 값 입력`}
          className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!inputValue.trim()}
          className="px-3 py-1.5 bg-gray-800 text-white text-sm rounded-lg hover:bg-gray-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          추가
        </button>
      </div>
    </div>
  );
};
