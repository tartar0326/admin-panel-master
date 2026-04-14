# 관리자 로그인 및 권한 구조

## DB 권한 구조

### 테이블 구성

| 테이블 | 설명 |
|--------|------|
| `admin_roles` | 역할 (슈퍼어드민, 마켓관리자, 정산관리자 등) |
| `admin_users` | 관리자 계정 (이메일, 비밀번호 해시, 역할) |
| `admin_permissions` | 권한 정의 (리소스:액션) |
| `admin_role_permissions` | 역할-권한 매핑 |

### 기본 역할

| 역할명 | 표시명 | 설명 |
|--------|--------|------|
| `super_admin` | 슈퍼 어드민 | 모든 권한 |
| `market_manager` | 마켓 관리자 | 마켓/입점신청 관리 |
| `settlement_manager` | 정산 관리자 | 정산 관리 |
| `coupon_manager` | 쿠폰 관리자 | 쿠폰 관리 |
| `app_manager` | 앱 관리자 | 앱/배너 관리 |
| `viewer` | 뷰어 | 읽기 전용 |

### 권한 형식

`리소스:액션` (예: `dashboard:read`, `markets:update`)

## 초기 설정

### 1. 환경 변수 (.env.local)

```
DATABASE_URL=postgresql://...
ADMIN_JWT_SECRET=영문숫자_32자이상_시크릿키
```

### 2. Admin 테이블 생성

```bash
yarn migrate:admin
```

또는 Supabase SQL Editor에서 `scripts/migrate-admin-tables.sql` 내용 실행.

### 3. 시드 실행 (기본 계정 생성)

```bash
yarn seed:admin
```

**기본 슈퍼어드민 계정:**
- 이메일: `admin@teenz.com`
- 비밀번호: `admin1234!`

## 권한 부여 방식 (테이블 변경 없음)

- **관리자 생성 시**: 개인 역할 자동 생성 (`admin_{이메일}`)
- **권한 관리**: 어드민 목록에서 "권한 관리" 클릭 → 리소스별 조회/생성/수정/삭제 체크박스로 추가
- **슈퍼어드민**: 전체 권한 (수정 불가)
- **역할 관리 페이지**: 사용자 전용 역할은 "사용자 전용" 뱃지 표시

## 로그인 플로우

1. `/login` → 이메일/비밀번호 입력
2. `loginAction` → `admin_users` 조회, bcrypt 비밀번호 검증
3. JWT 발급 → `admin_session` 쿠키 저장 (24시간)
4. `/admin` 접근 시 미들웨어에서 토큰 검증

## 로그아웃

헤더 우측 로그아웃 버튼 → `logoutAction` → 쿠키 삭제 → `/login` 리다이렉트
