"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import {
  getRolesWithPermissions,
  getAllPermissions,
  createRole,
  updateRole,
  deleteRole,
  updateRolePermissions,
} from "./actions";
import { RESOURCE_LABELS, ACTION_LABELS } from "@/lib/auth/types";

interface Permission {
  id: string;
  resource: string;
  action: string;
  displayName: string;
}

interface Role {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[]; // "resource:action" 형태
  userCount: number;
}

export default function RolesPage() {
  const { hasPermission } = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    displayName: "",
    description: "",
  });

  const canCreate = hasPermission("role_management", "create");
  const canUpdate = hasPermission("role_management", "update");
  const canDelete = hasPermission("role_management", "delete");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [rolesData, permsData] = await Promise.all([
        getRolesWithPermissions(),
        getAllPermissions(),
      ]);
      setRoles(rolesData);
      setPermissions(permsData);
    } catch (error) {
      console.error("데이터 로드 오류:", error);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setSelectedRole(null);
    setFormData({ name: "", displayName: "", description: "" });
    setShowModal(true);
  }

  function openEditModal(role: Role) {
    setSelectedRole(role);
    setFormData({
      name: role.name,
      displayName: role.displayName,
      description: role.description || "",
    });
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    try {
      if (selectedRole) {
        await updateRole(selectedRole.id, {
          displayName: formData.displayName,
          description: formData.description || null,
        });
        alert("역할이 수정되었습니다.");
      } else {
        await createRole({
          name: formData.name,
          displayName: formData.displayName,
          description: formData.description || null,
        });
        alert("역할이 생성되었습니다.");
      }
      setShowModal(false);
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

  async function handleDelete(role: Role) {
    if (role.isSystem) {
      alert("시스템 역할은 삭제할 수 없습니다.");
      return;
    }

    if (!confirm(`"${role.displayName}" 역할을 삭제하시겠습니까?`)) {
      return;
    }

    try {
      await deleteRole(role.id);
      alert("역할이 삭제되었습니다.");
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

  async function handlePermissionToggle(role: Role, permissionKey: string) {
    if (role.isSystem && role.name === "super_admin") {
      return; // super_admin 권한은 수정 불가
    }

    const newPermissions = role.permissions.includes(permissionKey)
      ? role.permissions.filter((p) => p !== permissionKey)
      : [...role.permissions, permissionKey];

    try {
      await updateRolePermissions(role.id, newPermissions);
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

  // 리소스별 그룹화
  const resourceGroups = permissions.reduce(
    (acc, perm) => {
      if (!acc[perm.resource]) {
        acc[perm.resource] = [];
      }
      acc[perm.resource].push(perm);
      return acc;
    },
    {} as Record<string, Permission[]>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-full">
      {/* 헤더 */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">역할 관리</h1>
          <p className="text-sm text-gray-500 mt-1">역할별 권한을 설정합니다.</p>
        </div>
        {canCreate && (
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            + 역할 추가
          </button>
        )}
      </div>

      {/* 역할 목록 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {roles.map((role) => (
          <div key={role.id} className="bg-white rounded-lg shadow overflow-hidden">
            <div className="p-4 border-b border-gray-200 flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-semibold">{role.displayName}</h3>
                  {role.isSystem && (
                    <span className="px-2 py-0.5 text-xs bg-gray-200 text-gray-600 rounded">
                      시스템
                    </span>
                  )}
                  {role.userCount === 1 && role.name.startsWith("admin_") && (
                    <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">
                      사용자 전용
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">{role.description || "설명 없음"}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {role.userCount}명 사용 중 · {role.permissions.length}개 권한
                </p>
              </div>
              <div className="flex gap-2">
                {canUpdate && !role.isSystem && (
                  <button
                    onClick={() => openEditModal(role)}
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    수정
                  </button>
                )}
                {canDelete && !role.isSystem && (
                  <button
                    onClick={() => handleDelete(role)}
                    className="text-sm text-red-600 hover:text-red-800"
                  >
                    삭제
                  </button>
                )}
              </div>
            </div>

            {/* 권한 체크박스 */}
            {role.name !== "super_admin" ? (
              <div className="p-4 max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500">
                      <th className="pb-2">리소스</th>
                      <th className="pb-2 text-center">조회</th>
                      <th className="pb-2 text-center">생성</th>
                      <th className="pb-2 text-center">수정</th>
                      <th className="pb-2 text-center">삭제</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(resourceGroups).map(([resource, perms]) => (
                      <tr key={resource} className="border-t border-gray-100">
                        <td className="py-2 font-medium">
                          {RESOURCE_LABELS[resource] || resource}
                        </td>
                        {["read", "create", "update", "delete"].map((action) => {
                          const perm = perms.find((p) => p.action === action);
                          const permKey = `${resource}:${action}`;
                          const hasIt = role.permissions.includes(permKey);

                          return (
                            <td key={action} className="py-2 text-center">
                              {perm ? (
                                <input
                                  type="checkbox"
                                  checked={hasIt}
                                  onChange={() => handlePermissionToggle(role, permKey)}
                                  disabled={!canUpdate}
                                  className="w-4 h-4 text-blue-600 rounded"
                                />
                              ) : (
                                <span className="text-gray-300">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 text-center text-gray-500">
                슈퍼 어드민은 모든 권한을 가집니다.
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 모달 */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">
              {selectedRole ? "역할 수정" : "역할 추가"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!selectedRole && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    역할 코드 (영문)
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value.toLowerCase() })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                    placeholder="예: product_manager"
                    pattern="[a-z_]+"
                    required
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">표시 이름</label>
                <input
                  type="text"
                  value={formData.displayName}
                  onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  placeholder="예: 상품 관리자"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  rows={3}
                  placeholder="역할에 대한 설명"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
                >
                  {selectedRole ? "수정" : "생성"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
