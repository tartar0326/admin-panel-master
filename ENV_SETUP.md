# 환경 변수 설정 가이드

## ⚠️ 필수 설정

현재 에러가 발생하는 이유는 Supabase 환경 변수가 설정되지 않았기 때문입니다.

```
Error: supabaseKey is required.
```

## 🔧 설정 방법

### 1단계: .env.local 파일 생성

프로젝트 루트 디렉토리에 `.env.local` 파일을 생성하세요:

```bash
# 경로: admin-panel/.env.local
```

### 2단계: Supabase 정보 입력

아래 내용을 복사하여 `.env.local` 파일에 붙여넣고, 실제 값으로 교체하세요:

```bash
# Supabase 프로젝트 URL
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co

# Supabase Service Role Key (서버에서만 사용, 관리자 권한)
# ⚠️ 이것만 필요합니다! Anon Key는 불필요
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.your-service-role-key
```

**중요 변경사항:** 이제 **Service Role Key만** 사용합니다. Anon Key는 더 이상 필요하지 않습니다.

### 3단계: Supabase에서 키 가져오기

1. **Supabase 프로젝트** 접속: https://supabase.com/dashboard
2. 프로젝트 선택
3. **Settings** → **API** 메뉴로 이동
4. 다음 값들을 복사:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **service_role** → `SUPABASE_SERVICE_ROLE_KEY`

**주의:** anon public 키는 복사하지 않아도 됩니다!

### 4단계: 개발 서버 재시작

환경 변수를 추가한 후에는 반드시 개발 서버를 재시작하세요:

```bash
# 서버 중지 (Ctrl + C)
# 서버 재시작
npm run dev
```

## 📋 .env.local 파일 예시

```bash
# Supabase 설정
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoic2VydmljZV9yb2xlIiwiaWF0IjoxNjQwOTk1MjAwLCJleHAiOjE5NTY1NzEyMDB9.example-service-role-key
```

## 🔒 보안 주의사항

⚠️ **절대로 다음 파일들을 Git에 커밋하지 마세요:**
- `.env.local`
- `.env`
- `.env.production`

`.gitignore` 파일에 이미 추가되어 있는지 확인하세요:

```gitignore
# .env 파일들
.env
.env.local
.env.development
.env.test
.env.production
```

## ✅ 확인 방법

환경 변수가 제대로 설정되었는지 확인하려면:

```bash
npm run dev
```

서버가 정상적으로 시작되고 에러가 없으면 성공입니다!

브라우저에서 http://localhost:3000/admin 접속 시:
- ✅ 로딩 화면이 보이고 데이터가 표시됨 → 성공
- ❌ `supabaseKey is required` 에러 → 환경 변수 재확인

## 🐛 문제 해결

### 문제 1: 여전히 에러가 발생하는 경우

1. `.env.local` 파일 위치 확인 (프로젝트 루트에 있어야 함)
2. 파일 이름 정확히 확인 (`.env.local`, 띄어쓰기 없음)
3. 환경 변수 이름 정확히 확인 (대소문자 구분)
4. 개발 서버 재시작 확인

### 문제 2: 빈 화면만 보이는 경우

1. 브라우저 콘솔 확인 (F12)
2. Supabase 키가 유효한지 확인
3. Supabase 프로젝트가 활성화되어 있는지 확인

### 문제 3: Realtime이 작동하지 않는 경우

1. Supabase 프로젝트에서 Realtime 활성화 확인
2. Database → Replication 메뉴
3. `market_verification_requests` 테이블의 Realtime 토글 ON

## 📞 추가 도움

더 자세한 내용은 다음 문서를 참고하세요:
- `SUPABASE_INTEGRATION.md` - Supabase 연동 가이드
- `README.md` - 프로젝트 전체 가이드

