"use client";

const ROLE_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  admin:    { bg: "bg-red-100",    text: "text-red-700",    label: "관리자" },
  manager:  { bg: "bg-orange-100", text: "text-orange-700", label: "매니저" },
  seller:   { bg: "bg-green-100",  text: "text-green-700",  label: "셀러" },
  customer: { bg: "bg-gray-100",   text: "text-gray-600",   label: "고객" },
};

export default function RoleBadge({ role }: { role: string }) {
  const c = ROLE_CONFIG[role] ?? { bg: "bg-gray-100", text: "text-gray-500", label: role };
  return <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${c.bg} ${c.text}`}>{c.label}</span>;
}
