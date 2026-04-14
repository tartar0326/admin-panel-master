"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import {
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  toggleAdminStatus,
  getAdminUserPermissions,
  updateAdminUserPermissions,
  getAllPermissions,
} from "./actions";
import { RESOURCE_LABELS, ACTION_LABELS } from "@/lib/auth/types";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  roleId: string;
  roleName: string;
  roleDisplayName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  permissionCount: number;
  isUserRole: boolean;
}

interface Permission {
  id: string;
  resource: string;
  action: string;
  displayName: string;
}

export default function AdminsPage() {
  const { hasPermission } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [formData, setFormData] = useState({
    email: "",
    name: "",
    password: "",
  });
  const [showPermModal, setShowPermModal] = useState(false);
  const [permUser, setPermUser] = useState<AdminUser | null>(null);
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [allPermissions, setAllPermissions] = useState<Permission[]>([]);

  const canCreate = hasPermission("admin_management", "create");
  const canUpdate = hasPermission("admin_management", "update");
  const canDelete = hasPermission("admin_management", "delete");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const usersData = await getAdminUsers();
      setUsers(usersData);
    } catch (error) {
      console.error("데이터 로드 오류:", error);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingUser(null);
    setFormData({ email: "", name: "", password: "" });
    setShowModal(true);
  }

  function openEditModal(user: AdminUser) {
    setEditingUser(user);
    setFormData({ email: user.email, name: user.name, password: "" });
    setShowModal(true);
  }

  async function openPermModal(user: AdminUser) {
    setPermUser(user);
    const [perms, all] = await Promise.all([
      getAdminUserPermissions(user.id),
      getAllPermissions(),
    ]);
    setUserPermissions(perms);
    setAllPermissions(all);
    setShowPermModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    try {
      if (editingUser) {
        await updateAdminUser(editingUser.id, {
          name: formData.name,
          password: formData.password || undefined,
        });
        alert("어드민 계정이 수정되었습니다.");
      } else {
        await createAdminUser({
          email: formData.email,
          name: formData.name,
          password: formData.password,
        });
        alert("어드민 계정이 생성되었습니다.");
      }
      setShowModal(false);
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

  async function handlePermToggle(permKey: string) {
    const [resource, action] = permKey.split(":");
    const isRemoving = userPermissions.includes(permKey);

    let newPerms: string[];
    if (isRemoving) {
      if (action === "read") {
        newPerms = userPermissions.filter((p) => !p.startsWith(`${resource}:`));
      } else {
        newPerms = userPermissions.filter((p) => p !== permKey);
      }
    } else {
      newPerms = [...userPermissions, permKey];
      if (["create", "update", "delete"].includes(action)) {
        const readKey = `${resource}:read`;
        if (!newPerms.includes(readKey)) {
          newPerms.push(readKey);
        }
      }
    }
    setUserPermissions(newPerms);
  }

  async function handlePermSave() {
    if (!permUser) return;
    try {
      await updateAdminUserPermissions(permUser.id, userPermissions);
      alert("접근 권한이 저장되었습니다.");
      setShowPermModal(false);
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

  async function handleToggleStatus(user: AdminUser) {
    if (!confirm(`${user.name} 계정을 ${user.isActive ? "비활성화" : "활성화"} 하시겠습니까?`)) {
      return;
    }

    try {
      await toggleAdminStatus(user.id, !user.isActive);
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

  async function handleDelete(user: AdminUser) {
    if (!confirm(`${user.name} 계정을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`)) {
      return;
    }

    try {
      await deleteAdminUser(user.id);
      alert("계정이 삭제되었습니다.");
      loadData();
    } catch (error: any) {
      alert(error.message || "오류가 발생했습니다.");
    }
  }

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
          <h1 className="text-2xl font-bold text-gray-900">어드민 계정 관리</h1>
          <p className="text-sm text-gray-500 mt-1">
            어드민 패널에 접근할 수 있는 관리자 계정을 관리합니다.
          </p>
        </div>
        {canCreate && (
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            + 어드민 추가
          </button>
        )}
      </div>

      {/* 테이블 */}
      <div className="bg-white rounded-lg shadow overflow-hidden min-w-0">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                이름 / 이메일
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                역할
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                상태
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                마지막 로그인
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                액션
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {users.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{user.name}</div>
                    <div className="text-sm text-gray-500">{user.email}</div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {user.roleName === "super_admin" ? (
                    <span className="text-xs text-gray-600">전체 권한</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-600">
                        {user.permissionCount}개
                      </span>
                      {canUpdate && (
                        <button
                          onClick={() => openPermModal(user)}
                          className="text-xs text-blue-600 hover:text-blue-800"
                        >
                          권한 관리
                        </button>
                      )}
                    </div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      user.isActive ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                    }`}
                  >
                    {user.isActive ? "활성" : "비활성"}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("ko-KR") : "없음"}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                  {canUpdate && (
                    <>
                      <button
                        onClick={() => openEditModal(user)}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => handleToggleStatus(user)}
                        className={
                          user.isActive
                            ? "text-orange-600 hover:text-orange-900"
                            : "text-green-600 hover:text-green-900"
                        }
                      >
                        {user.isActive ? "비활성화" : "활성화"}
                      </button>
                    </>
                  )}
                  {canDelete && user.roleName !== "super_admin" && (
                    <button
                      onClick={() => handleDelete(user)}
                      className="text-red-600 hover:text-red-900"
                    >
                      삭제
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {/* 모달 */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">
              {editingUser ? "어드민 수정" : "어드민 추가"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingUser && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                    required
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  비밀번호 {editingUser && "(변경 시에만 입력)"}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  required={!editingUser}
                  minLength={8}
                />
              </div>
              {!editingUser && (
                <p className="text-xs text-gray-500">
                  생성 후 &quot;권한 관리&quot;에서 접근 권한을 추가할 수 있습니다.
                </p>
              )}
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
                  {editingUser ? "수정" : "생성"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 권한 관리 모달 */}
      {showPermModal && permUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold">{permUser.name} 접근 권한</h3>
              <p className="text-sm text-gray-500 mt-1">{permUser.email}</p>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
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
                  {Object.entries(
                    allPermissions.reduce(
                      (acc, p) => {
                        if (!acc[p.resource]) acc[p.resource] = [];
                        acc[p.resource].push(p);
                        return acc;
                      },
                      {} as Record<string, Permission[]>
                    )
                  ).map(([resource, perms]) => (
                    <tr key={resource} className="border-t border-gray-100">
                      <td className="py-2 font-medium">
                        {RESOURCE_LABELS[resource] || resource}
                      </td>
                      {["read", "create", "update", "delete"].map((action) => {
                        const perm = perms.find((p) => p.action === action);
                        const permKey = `${resource}:${action}`;
                        const hasIt = userPermissions.includes(permKey);

                        return (
                          <td key={action} className="py-2 text-center">
                            {perm ? (
                              <input
                                type="checkbox"
                                checked={hasIt}
                                onChange={() => handlePermToggle(permKey)}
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
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowPermModal(false)}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handlePermSave}
                className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
