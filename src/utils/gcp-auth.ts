/**
 * GCP 서비스 계정 → OAuth2 액세스 토큰 발급
 * jose(JWT)를 이용해 서비스 계정 키로 서명 후 Google Token 엔드포인트에서 토큰 교환
 * 만료 60초 전까지 메모리 캐시 재사용
 */

import { SignJWT, importPKCS8 } from 'jose';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

interface TokenCache {
  token: string;
  expiry: number; // Unix timestamp (seconds)
}

let tokenCache: TokenCache | null = null;

function getServiceAccountCredentials() {
  const raw = process.env.GCP_SA_KEY_JSON;
  if (!raw) throw new Error('GCP_SA_KEY_JSON 환경변수가 설정되지 않았습니다.');

  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed.client_email || !parsed.private_key) {
      throw new Error('GCP_SA_KEY_JSON에 client_email 또는 private_key가 없습니다.');
    }
    return parsed as { client_email: string; private_key: string };
  } catch (e) {
    throw new Error(`GCP_SA_KEY_JSON 파싱 실패: ${e instanceof Error ? e.message : e}`);
  }
}

export async function getGCPAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  // 만료 60초 이상 남아 있으면 캐시 반환
  if (tokenCache && tokenCache.expiry > now + 60) {
    return tokenCache.token;
  }

  const { client_email, private_key } = getServiceAccountCredentials();

  const privateKey = await importPKCS8(private_key, 'RS256');

  const jwt = await new SignJWT({
    iss: client_email,
    sub: client_email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .sign(privateKey);

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  const data = await res.json();

  if (!res.ok || !data.access_token) {
    throw new Error(`GCP 인증 실패 (${res.status}): ${JSON.stringify(data)}`);
  }

  tokenCache = {
    token: data.access_token as string,
    expiry: now + (Number(data.expires_in) || 3600),
  };

  return tokenCache.token;
}
