# 관리자 패널 아키텍처

## 🏗️ Service Role 기반 아키텍처

### 설계 원칙
모든 데이터 접근은 **Service Role Key**를 통해 서버 사이드에서만 이루어집니다.

```
클라이언트 컴포넌트 → Server Actions → Supabase (Service Role)
```

### 🔐 보안 모델

#### ✅ 현재 구조
```typescript
// 클라이언트 컴포넌트
"use client"
↓
// Server Actions (queries.ts, actions.ts)
"use server"
↓
// Service Role Key 사용
supabaseAdmin
```

**장점:**
- ✅ Service Role Key가 클라이언트에 절대 노출되지 않음
- ✅ 모든 데이터 접근이 서버를 통해 제어됨
- ✅ RLS 정책을 무시하고 전체 데이터 접근 가능
- ✅ 관리자 전용 패널에 최적화됨

## 📁 파일 구조

```
src/
├── lib/
│   ├── supabase.ts           # ⚠️ 서버 전용 (Service Role)
│   └── supabaseClient.ts     # ⚠️ 서버 전용 (Service Role)
│
└── app/admin/
    ├── page.tsx              # 대시보드 (클라이언트)
    └── applications/
        ├── page.tsx          # 신청 목록 (클라이언트)
        ├── [id]/
        │   └── page.tsx      # 신청 상세 (클라이언트)
        ├── queries.ts        # 📊 데이터 조회 Server Actions
        └── actions.ts        # ⚡ 데이터 변경 Server Actions
```

## 📊 Server Actions

### queries.ts - 데이터 조회
```typescript
"use server";

// ✅ Service Role로 데이터 조회
export async function getAllApplications() { }
export async function getApplicationById(id: string) { }
export async function getDashboardStats() { }
export async function getRecentApplications(limit: number) { }
```

### actions.ts - 데이터 변경
```typescript
"use server";

// ✅ Service Role로 데이터 수정
export async function approveApplication(id: string, adminId: string) { }
export async function rejectApplication(id: string, reason: string, adminId: string) { }
```

## 🔄 데이터 흐름

### 1. 대시보드 로딩
```typescript
// 클라이언트 컴포넌트
const stats = await getDashboardStats();
const recent = await getRecentApplications(5);
```

### 2. 신청 목록 로딩
```typescript
// 클라이언트 컴포넌트
const applications = await getAllApplications();
```

### 3. 신청 상세 로딩
```typescript
// 클라이언트 컴포넌트
const application = await getApplicationById(id);
```

### 4. 승인/반려 처리
```typescript
// 클라이언트 컴포넌트에서 호출
await approveApplication(id, adminId);
await rejectApplication(id, reason, adminId);
```

## ⚡ 실시간 업데이트

Supabase Realtime 대신 **폴링(Polling)** 방식 사용:

```typescript
// 주기적으로 데이터 새로고침
useEffect(() => {
  const interval = setInterval(() => {
    fetchData();
  }, 5000); // 5초마다

  return () => clearInterval(interval);
}, []);
```

**이유:**
- Service Role은 서버에서만 사용 가능
- 클라이언트에서 Realtime 구독 불가
- 폴링으로 유사한 실시간 경험 제공

## 🎯 사용 가이드

### ❌ 하지 말아야 할 것

```typescript
// ❌ 클라이언트에서 직접 Supabase 호출
"use client";
import { supabase } from "@/lib/supabase";
const { data } = await supabase.from("...").select();
```

### ✅ 올바른 방법

```typescript
// ✅ Server Action을 통해 데이터 가져오기
"use client";
import { getAllApplications } from "./queries";
const data = await getAllApplications();
```

## 🔧 새 기능 추가 시

### 1. 데이터 조회 기능
`queries.ts`에 Server Action 추가:

```typescript
"use server";

export async function getMyData() {
  const { data, error } = await supabaseAdmin
    .from("my_table")
    .select("*");
  
  if (error) throw error;
  return data;
}
```

### 2. 데이터 수정 기능
`actions.ts`에 Server Action 추가:

```typescript
"use server";

export async function updateMyData(id: string, payload: any) {
  const { error } = await supabaseAdmin
    .from("my_table")
    .update(payload)
    .eq("id", id);
  
  if (error) throw error;
  return { success: true };
}
```

### 3. 클라이언트에서 사용
```typescript
"use client";

import { getMyData, updateMyData } from "./queries";

export default function MyComponent() {
  const [data, setData] = useState([]);

  useEffect(() => {
    async function fetchData() {
      const result = await getMyData();
      setData(result);
    }
    fetchData();
  }, []);

  const handleUpdate = async () => {
    await updateMyData(id, payload);
  };
}
```

## 📊 성능 고려사항

### 폴링 주기 조정
```typescript
// 대시보드: 5초마다
setInterval(fetchDashboard, 5000);

// 신청 목록: 5초마다
setInterval(fetchApplications, 5000);

// 신청 상세: 3초마다 (더 자주)
setInterval(fetchApplication, 3000);
```

### 최적화 팁
1. **필요한 컬럼만 조회**: `.select("id, name, status")`
2. **적절한 필터링**: `.eq()`, `.filter()` 사용
3. **페이지네이션**: `.range()` 사용
4. **캐싱**: React Query 등 고려

## 🔒 환경 변수

```bash
# .env.local

# ⚠️ 절대 클라이언트에 노출되지 않음
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# 📌 URL은 NEXT_PUBLIC이지만 Service Role만 사용
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
```

**중요:** Anon Key는 더 이상 사용하지 않습니다!

## 🎓 요약

| 항목 | 방식 |
|------|------|
| 데이터 조회 | Server Actions (queries.ts) |
| 데이터 변경 | Server Actions (actions.ts) |
| 인증 | Service Role Key (서버만) |
| 실시간 업데이트 | 폴링 (5초 간격) |
| 권한 | 전체 (RLS 무시) |
| 보안 | 서버 사이드만 DB 접근 |

모든 데이터 접근이 서버를 통해 이루어지므로 안전하고 통제 가능합니다! 🔐

