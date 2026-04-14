"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SettlementsPage() {
  const router = useRouter();

  useEffect(() => {
    // 기본적으로 한국 정산 관리 페이지로 리다이렉트
    router.push("/admin/settlements/kr");
  }, [router]);

  return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}
