# 🎯 TEENZ Admin Panel - 셀러 마켓 입점 관리 시스템

TEENZ 플랫폼의 셀러 마켓 입점 신청을 관리하는 **어드민 패널(Admin Panel)** 입니다.  
안정적인 LTS 버전 기반으로 구축되었습니다.

---

## 🛠 기술 스택

| 분류 | 기술 | 버전 |
|------|------|------|
| **Framework** | Next.js (App Router) | 14.1.0 |
| **Language** | TypeScript | 5.3.3 |
| **Runtime** | Node.js | 20.x LTS |
| **Styling** | TailwindCSS | 3.4.1 |
| **Database** | Supabase (PostgreSQL) | Latest |
| **Auth** | Supabase Auth | Latest |
| **Linter** | ESLint | 8.56.0 |
| **Formatter** | Prettier | 3.2.5 |

---

## 📁 프로젝트 구조

```
teenz-admin-panel/
├── src/
│   ├── app/
│   │   ├── admin/
│   │   │   ├── applications/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── page.tsx       # 입점 신청 상세
│   │   │   │   ├── page.tsx           # 입점 신청 목록
│   │   │   │   └── actions.ts         # 승인/반려 서버 액션
│   │   │   ├── layout.tsx             # 어드민 레이아웃
│   │   │   └── page.tsx               # 대시보드
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── components/
│   │   ├── admin/
│   │   │   ├── ApprovalModal.tsx      # 승인 모달
│   │   │   └── RejectionModal.tsx     # 반려 모달
│   │   └── layout/
│   │       ├── Sidebar.tsx            # 사이드바
│   │       └── Header.tsx             # 헤더
│   │
│   ├── lib/
│   │   ├── supabaseClient.ts          # Supabase 클라이언트
│   │   └── utils.ts                   # 유틸 함수
│   │
│   ├── types/
│   │   └── admin.types.ts             # 타입 정의
│   │
│   └── middleware.ts                   # 권한 관리
│
├── .eslintrc.json
├── .prettierrc
├── tailwind.config.js
├── tsconfig.json
└── package.json
```

---

## 🚀 시작하기

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경 변수 설정

`.env` 파일을 생성하고 Supabase 정보를 입력합니다:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다.

### 4. 빌드

```bash
npm run build
npm start
```

---

## 🎯 주요 기능

### 1️⃣ 대시보드 (`/admin`)
- **통계 카드**: 대기중, 승인, 반려, 전체 마켓 수
- **빠른 액션**: 대기중 신청, 전체 목록, 승인된 마켓
- **최근 활동**: 최근 신청 내역 테이블

### 2️⃣ 입점 신청 목록 (`/admin/applications`)
- **필터링**:
  - 상태 (전체/대기중/승인됨/반려됨)
  - 국가 (전체/한국/베트남)
  - 검색 (마켓명, 이메일)
- **정렬**: 신청일 오름/내림차순
- **페이지네이션**: 20개 단위 (추후 구현)
- **상태 뱃지**: 색상별 시각적 구분
  - 🟡 대기중 (노란색)
  - 🟢 승인됨 (초록색)
  - 🔴 반려됨 (빨간색)

### 3️⃣ 입점 신청 상세 (`/admin/applications/[id]`)
- **섹션 구성**:
  1. 마켓 정보
  2. SNS 정보
  3. 사업자 정보
  4. 정산 정보
  5. 신청 정보
  6. 승인/반려 (pending 시만 표시)
- **기능**:
  - 모든 데이터 표시
  - 파일 다운로드
  - 승인/반려 모달

### 4️⃣ 승인 처리
- **확인 모달** 표시
- **자동 생성**:
  - `markets` - 마켓 기본 정보
  - `market_sellers` - 셀러 연결
  - `market_inquiry_info` - 문의 정보
  - `market_settlements` - 정산 정보
  - `market_business_info` - 사업자 정보
  - `market_bank_accounts` - 은행 계좌
- **상태 업데이트**: `market_verification_requests`
- **트랜잭션**: 실패 시 롤백 (권장)

### 5️⃣ 반려 처리
- **반려 사유 입력** (최소 10자)
- **상태 업데이트**: `market_verification_requests`
- **사유 저장**: `reject_reason` 필드

---

## 🎨 UI/UX 디자인

### 브랜드 컬러
- **Primary**: `#212553` (네이비 블루)
- **Dark**: `#222222` (다크 그레이)
- **Light**: `#f9f9f9` (라이트 그레이)

### 상태 뱃지
- `pending` → `bg-yellow-100 text-yellow-700`
- `approved` → `bg-green-100 text-green-700`
- `rejected` → `bg-red-100 text-red-700`

### 버튼
- **승인**: 초록색 (`bg-green-600`)
- **반려**: 빨간색 (`bg-red-600`)
- **취소**: 회색 (`bg-gray-300`)

### 반응형
- 모바일, 태블릿, 데스크톱 모두 지원
- Tailwind responsive classes 활용

---

## 🗄 데이터베이스 구조

### Supabase Tables (절대 수정 금지)

#### 1. `market_verification_requests`
입점 신청서 정보
```typescript
{
  id: string;
  status: "pending" | "approved" | "rejected";
  market_name: string;
  country: "KR" | "VN";
  requested_by: string;
  market_inquiry_email: string;
  market_inquiry_phone: string;
  sns: object;
  settlement_bank: string;
  settlement_bank_account_holder: string;
  settlement_bank_account_number: string;
  reject_reason?: string;
  reviewed_by?: string;
  market_id?: string;
  created_at: string;
  updated_at: string;
}
```

#### 2. `markets`
승인된 마켓 정보

#### 3. `market_sellers`
마켓-셀러 연결

#### 4. `market_inquiry_info`
마켓 문의 정보

#### 5. `market_settlements`
마켓 정산 정보

#### 6. `market_business_info`
마켓 사업자 정보

#### 7. `market_bank_accounts`
마켓 은행 계좌 목록

---

## 🧪 테스트 시나리오

1. ✅ 대기중 신청서 목록 정상 조회
2. ✅ 필터링 (상태, 국가) 정상 작동
3. ✅ 검색 (마켓명, 이메일) 정상 작동
4. ✅ 신청서 상세 보기 정상 표시
5. ✅ 승인 처리 시 market/settlement 등 일괄 생성
6. ✅ 반려 처리 시 reject_reason 정상 저장
7. ✅ 이미 처리된 신청서 재처리 시 에러 표시
8. ✅ 반려 사유 10자 미만 시 에러 표시

---

## 🔒 보안

### 미들웨어 (`src/middleware.ts`)
- `/admin/*` 경로에 대한 접근 제어
- `role` 쿠키 확인 (`admin` 또는 `manager`)
- 권한 없을 시 `/login`으로 리디렉션 (현재는 비활성화)

### Supabase Client
- **클라이언트 사이드**: `supabase` (Anon Key)
- **서버 사이드**: `supabaseAdmin` (Service Role Key)
- Service Role Key는 서버 액션에서만 사용

---

## 📋 명령어

```bash
# 개발 서버 실행
npm run dev

# 프로덕션 빌드
npm run build
npm start

# 코드 품질 검사
npm run lint

# 코드 포맷팅
npm run format
```

---

## 🚧 추후 개발 예정

- [ ] 실제 Supabase 데이터 연동
- [ ] 페이지네이션 구현
- [ ] 파일 업로드 기능
- [ ] 이미지 미리보기
- [ ] 실시간 알림
- [ ] 활동 로그
- [ ] 통계 차트
- [ ] 엑셀 다운로드
- [ ] 일괄 처리 기능

---

## 📞 문의

- **Email**: dev@teenz-corp.com
- **Website**: https://teenz-corp.com

---

**© 2025 TEENZ Corp. All rights reserved.**
