# Supabase 연동 가이드

## ✅ 완료된 기능

### 1. 실시간 데이터 연동
모든 페이지가 Supabase DB와 실시간으로 연동됩니다:

- **대시보드** (`/admin`)
  - 실시간 통계 (대기중/승인/반려/전체 건수)
  - 오늘 신청 건수
  - 평균 처리 시간
  - 최근 신청 5건 표시
  
- **신청 목록** (`/admin/applications`)
  - 전체 입점 신청 목록
  - 상태/국가/검색어로 필터링
  - URL 파라미터 지원 (예: `?status=pending`)
  
- **신청 상세** (`/admin/applications/[id]`)
  - 신청서의 모든 정보 표시
  - 승인/반려 처리 가능

### 2. 실시간 업데이트 (Realtime)
Supabase Realtime을 활용하여 다른 관리자가 신청서를 처리하면 자동으로 화면이 업데이트됩니다.

### 3. 승인/반려 처리
- **승인**: `market_verification_requests`, `sellers`, `markets`, `market_sellers`, `market_inquiry_info`, `market_settlements`, `market_business_info`, `market_bank_accounts` 테이블 자동 업데이트
  - 은행 코드 → 은행명 자동 매핑 (한국 22개 은행, 베트남 20개 은행 지원)
  - **트랜잭션 처리**: 에러 발생 시 생성된 모든 데이터 자동 롤백
  - 첨부 파일은 원본 신청서에만 보관 (중복 저장 안 함)
- **반려**: 사유와 함께 반려 처리

## 🔧 환경 변수 설정

`.env.local` 파일에 다음 환경 변수를 설정하세요:

```bash
# Supabase 프로젝트 URL
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url

# ⚠️ Service Role Key만 사용 (Anon Key 불필요)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

**주의:** Anon Key는 더 이상 사용하지 않습니다. Service Role Key만 필요합니다.

## 🏗️ 아키텍처

**Service Role 기반 아키텍처**를 사용합니다:

```
클라이언트 컴포넌트 → Server Actions → Supabase (Service Role)
```

- **모든 데이터 접근**: Server Actions를 통해서만 가능
- **Service Role Key**: 서버에서만 사용 (절대 클라이언트 노출 안됨)
- **RLS 정책**: 무시하고 전체 데이터 접근

자세한 내용은 `ARCHITECTURE.md`를 참고하세요.

## 📊 필요한 Supabase 테이블

### market_verification_requests
입점 신청서 정보를 저장하는 메인 테이블

```sql
CREATE TABLE market_verification_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  status TEXT DEFAULT 'pending',
  requested_by UUID REFERENCES sellers(id),
  country TEXT,
  
  -- 셀러 정보
  seller_realname TEXT,
  seller_email TEXT,
  seller_phone TEXT,
  
  -- 사업자 정보
  business_type TEXT,
  business_name TEXT,
  business_representative_name TEXT,
  business_tax_code TEXT,
  business_tax_type TEXT,
  business_ecommerce_code TEXT,
  business_address TEXT,
  business_email TEXT,
  business_phone TEXT,
  
  -- 마켓 정보
  market_name TEXT,
  market_styles TEXT[],
  market_target_age TEXT[],
  market_inquiry_email TEXT,
  market_inquiry_phone TEXT,
  sns JSONB,
  
  -- 정산 정보
  settlement_bank TEXT,
  settlement_bank_account_holder TEXT,
  settlement_bank_account_number TEXT,
  
  -- 배송 정보
  shipping_company_id TEXT,
  shipping_fee INTEGER,
  shipping_return_fee INTEGER,
  
  -- 첨부 파일
  files JSONB,
  
  -- 승인/반려 정보
  market_id UUID,
  reviewed_by UUID,
  reject_reason TEXT,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### market_business_info
마켓의 사업자 정보 저장 (심사 통과 후 공식 프로필)

```sql
CREATE TABLE market_business_info (
  id UUID PRIMARY KEY REFERENCES markets(id),
  business_type TEXT, -- 'individual' 또는 'corporate'
  business_name TEXT,
  representative_name TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  detailed_address TEXT,
  tax_code TEXT,
  tax_type TEXT,
  ecommerce_code TEXT, -- 통신판매업신고번호
  files JSONB, -- 첨부 파일 (사업자등록증, 통신판매업신고증 등)
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**참고**: `id` 컬럼이 PK이며 markets 테이블의 id를 참조합니다 (1:1 관계)

### market_bank_accounts
마켓 소유 은행 계좌 목록 (복수 계좌 지원)

```sql
CREATE TABLE market_bank_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  market_id UUID REFERENCES markets(id),
  country TEXT,
  currency TEXT,
  bank_name TEXT,
  bank_code TEXT,
  account_number TEXT,
  account_holder_name TEXT,
  verification_status TEXT DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
  is_active BOOLEAN DEFAULT true,
  is_primary BOOLEAN DEFAULT false, -- 주계좌 여부
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Realtime 활성화
Supabase 대시보드에서 Realtime을 활성화하세요:

1. Database → Replication 메뉴
2. `market_verification_requests` 테이블 선택
3. Realtime 토글 활성화

## 🚀 사용 방법

### 1. 대시보드 접속
```
http://localhost:3000/admin
```
- 실시간 통계 확인
- 최근 신청 내역 확인
- 빠른 액션 버튼 사용

### 2. 신청 목록 확인
```
http://localhost:3000/admin/applications
```
- 전체 신청 목록 확인
- 상태, 국가, 검색어로 필터링
- URL 파라미터로 직접 필터링 가능
  - `/admin/applications?status=pending` - 대기중만
  - `/admin/applications?country=KR` - 한국만
  - `/admin/applications?search=홍길동` - 검색

### 3. 신청서 처리
```
http://localhost:3000/admin/applications/[id]
```
- 신청서 상세 정보 확인
- 승인 버튼 클릭 → 자동으로 마켓 생성
- 반려 버튼 클릭 → 반려 사유 입력

## 🎨 디자인 시스템

### 브랜드 컬러
- **Primary**: #222222 (다크 그레이)
- **Light**: #FFFFFF (순백)
- **Accent**: 밝은 그레이 톤

### 특징
- 미니멀하고 세련된 디자인
- 명확한 정보 계층
- 부드러운 인터랙션
- 실시간 업데이트 피드백

## 🔍 주요 기능

### 실시간 통계
```typescript
// 자동으로 계산되는 통계
- 대기중 신청 수
- 오늘 신청 수
- 평균 처리 시간 (일)
- 승인/반려/전체 건수
```

### 자동 마켓 생성 (승인 시)
승인을 누르면 다음이 자동으로 생성됩니다:
1. `sellers` - 셀러 상태 업데이트 (active, verified)
2. `markets` - 새 마켓
3. `market_sellers` - 셀러 연결
4. `market_inquiry_info` - 문의 정보
5. `market_settlements` - 정산 정보
6. `market_business_info` - 사업자 정보
7. `market_bank_accounts` - 은행 계좌 (은행명 자동 매핑)
8. `market_verification_requests` - 상태 업데이트

**트랜잭션 보장**
- 모든 작업이 성공해야 승인 완료
- 중간에 에러 발생 시 생성된 모든 데이터 자동 삭제 (롤백)
- 셀러 상태도 원래대로 복원

### 상태 관리
- `pending` - 대기중 (노란색)
- `approved` - 승인됨 (초록색)
- `rejected` - 반려됨 (빨간색)

### 은행 코드 자동 매핑
승인 시 은행 코드가 은행명으로 자동 변환되어 저장됩니다:

**한국 은행 (22개)**
- KB국민은행(004), IBK기업은행(003), NH농협은행(011), 우리은행(020)
- 신한은행(088), 하나은행(081), SC제일은행(023), 한국씨티은행(027)
- 지방은행: 대구(031), 부산(032), 광주(034), 제주(035), 전북(037), 경남(039)
- 기타: 새마을금고(045), 신협(048), 상호저축은행(050), 우체국(071)
- 인터넷은행: 케이뱅크(089), 카카오뱅크(090), 토스뱅크(092)

**베트남 은행 (20개)**
- Vietcombank(VCB), BIDV, Vietinbank(VTB), ACB, Techcombank(TCB)
- MB Bank, VPBank, TPBank, Sacombank, SHB, Eximbank 등

매핑되지 않은 은행 코드는 원래 코드가 그대로 표시됩니다.

## 🐛 트러블슈팅

### Realtime이 작동하지 않는 경우
1. Supabase 프로젝트 설정에서 Realtime이 활성화되어 있는지 확인
2. RLS (Row Level Security) 정책 확인
3. 브라우저 콘솔에서 WebSocket 연결 확인

### 데이터가 표시되지 않는 경우
1. `.env.local` 파일의 환경 변수 확인
2. Supabase 테이블 구조 확인
3. 브라우저 콘솔의 에러 메시지 확인

### 승인/반려가 작동하지 않는 경우
1. `SUPABASE_SERVICE_ROLE_KEY` 설정 확인
2. RLS 정책에서 service role 권한 확인
3. 관련 테이블들 (markets, market_sellers 등) 존재 확인

### 승인 중 에러가 발생한 경우
- 자동으로 롤백되어 데이터 불일치 없음
- 브라우저 콘솔에서 "롤백 시작", "롤백 완료" 메시지 확인
- 에러 메시지와 함께 "변경사항이 모두 취소되었습니다" 표시

## 📝 참고사항

- 모든 데이터는 실시간으로 동기화됩니다
- 여러 관리자가 동시에 작업할 수 있습니다
- 승인/반려 처리는 되돌릴 수 없으니 신중히 진행하세요
- 파일 업로드 기능은 Supabase Storage와 추가 연동이 필요합니다

