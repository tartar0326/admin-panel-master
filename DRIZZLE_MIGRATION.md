# Drizzle ORM 마이그레이션 완료

## ✅ 완료된 작업

### 1. 패키지 설치
- `drizzle-orm`: Drizzle ORM 코어
- `drizzle-kit`: Drizzle 마이그레이션 도구
- `postgres`: PostgreSQL 드라이버
- `@supabase/supabase-js`: Storage용 (유지)

### 2. 설정 파일 생성
- `drizzle.config.ts`: Drizzle 설정 파일
- `src/lib/db/index.ts`: 데이터베이스 연결 설정
- `src/lib/db/schema.ts`: 모든 테이블 스키마 정의

### 3. 변환된 파일들

#### Queries (데이터 조회)
- ✅ `src/app/admin/applications/queries.ts`
- ✅ `src/app/admin/markets/queries.ts`
- ✅ `src/app/admin/products/queries.ts`
- ✅ `src/app/admin/settlements/queries.ts`
- ✅ `src/app/admin/apps/queries.ts`

#### Actions (데이터 변경)
- ✅ `src/app/admin/applications/actions.ts`
- ✅ `src/app/admin/markets/actions.ts`
- ✅ `src/app/admin/apps/actions.ts` (Storage는 Supabase 유지)

## 📋 환경 변수 설정

`.env.local` 파일에 다음 환경 변수를 추가하세요:

```bash
# Supabase 프로젝트 URL (Storage용)
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url

# Supabase Service Role Key (Storage용)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# PostgreSQL 연결 문자열 (Drizzle용)
# Supabase의 경우: Settings > Database > Connection string > URI
DATABASE_URL=postgresql://postgres:[PASSWORD]@[HOST]:[PORT]/postgres
```

**중요**: Supabase의 경우 Database Settings에서 Connection string을 복사하여 사용하세요.

## 🏗️ 주요 변경사항

### 1. 데이터베이스 연결
- **이전**: Supabase 클라이언트 직접 사용
- **현재**: Drizzle ORM을 통한 PostgreSQL 연결

### 2. 쿼리 방식
- **이전**: `supabaseAdmin.from("table").select()`
- **현재**: `db.select().from(table)`

### 3. 트랜잭션
- **이전**: 수동 롤백 처리
- **현재**: Drizzle의 `db.transaction()` 사용

### 4. Storage
- **유지**: Supabase Storage는 기존 클라이언트 유지 (이미지 업로드 등)

## 📊 스키마 정의된 테이블

- `sellers`
- `market_verification_requests`
- `markets`
- `market_sellers`
- `market_inquiry_info`
- `market_settlements`
- `market_business_info`
- `market_bank_accounts`
- `products`
- `app_banners`

## 🔧 다음 단계

### 1. 마이그레이션 생성 (선택사항)
```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

### 2. 타입 생성 (선택사항)
```bash
npx drizzle-kit generate:types
```

### 3. 테스트
- 각 페이지에서 데이터 조회/변경 기능 테스트
- 트랜잭션 동작 확인
- Storage 기능 확인

## ⚠️ 주의사항

1. **DATABASE_URL 설정 필수**: Drizzle을 사용하려면 DATABASE_URL이 반드시 설정되어야 합니다.

2. **Storage는 Supabase 유지**: 이미지 업로드 등 Storage 기능은 기존 Supabase 클라이언트를 계속 사용합니다.

3. **트랜잭션**: Drizzle의 트랜잭션은 자동으로 롤백되므로 에러 처리에 주의하세요.

4. **타입 안정성**: Drizzle은 타입 안정성을 제공하지만, JSONB 필드는 `any` 타입으로 처리될 수 있습니다.

## 📚 참고 자료

- [Drizzle ORM 공식 문서](https://orm.drizzle.team/)
- [Drizzle + Supabase 가이드](https://supabase.com/docs/guides/database/drizzle)
- [Drizzle + Next.js 가이드](https://orm.drizzle.team/docs/get-started-postgresql#nextjs)


