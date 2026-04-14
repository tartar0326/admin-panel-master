"use server";

import { supabaseAdmin } from "@/lib/supabaseClient";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { sellers, markets, marketSellers } from "@drizzle/schemas";
import { eq, desc, inArray } from "drizzle-orm";

// 마켓 정보 타입
export interface MarketInfo {
  id: string;
  tag: string;
  country: string;
  status: string;
  isActive: boolean;
}

// 셀러 상세 정보 타입
export interface SellerInfo {
  id: string;
  realName: string;
  email: string;
  phoneNumber: string | null;
  country: string;
  status: string | null;
  verificationStatus: string | null;
  createdAt: string;
  markets: MarketInfo[];
}

export interface UserAccount {
  id: string;
  email: string;
  email_confirmed_at: string | null;
  phone: string | null;
  phone_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  last_sign_in_at: string | null;
  user_metadata: {
    role?: "seller" | "buyer";
    name?: string;
    avatar_url?: string;
    [key: string]: any;
  };
  app_metadata: {
    provider?: string;
    providers?: string[];
    [key: string]: any;
  };
  is_active: boolean;
  is_seller: boolean;
  is_buyer: boolean;
  is_dummy: boolean; // @dummy.com 이메일 여부
  // 소셜 로그인 정보
  auth_providers: string[]; // 로그인에 사용된 모든 프로바이더 목록
  primary_provider: string | null; // 주요 로그인 프로바이더
  is_social_login: boolean; // 소셜 로그인 여부
  // 셀러 전용 정보
  seller_info?: SellerInfo;
}

/**
 * 모든 사용자 계정 조회 (Supabase Auth)
 */
export async function getAllUsers(): Promise<UserAccount[]> {
  await requirePermission("accounts", "read");
  try {
    // 모든 사용자를 가져오기 위해 페이지네이션 처리
    const allAuthUsers: any[] = [];
    let page = 1;
    const perPage = 1000; // 최대 1000개씩 가져오기

    while (true) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

      if (error) {
        console.error("사용자 목록 조회 오류:", error);
        break;
      }

      if (!data?.users || data.users.length === 0) {
        break;
      }

      allAuthUsers.push(...data.users);

      // 가져온 수가 perPage보다 적으면 마지막 페이지
      if (data.users.length < perPage) {
        break;
      }

      page++;
    }

    if (allAuthUsers.length === 0) {
      return [];
    }

    // sellers 테이블에서 모든 셀러 이메일 조회 (간단하게)
    const sellerEmails = new Set<string>();
    const sellerMap = new Map<string, SellerInfo>();
    
    try {
      const sellerList = await db
        .select({
          id: sellers.id,
          realName: sellers.realName,
          email: sellers.email,
          phoneNumber: sellers.phoneNumber,
          country: sellers.country,
          status: sellers.status,
          verificationStatus: sellers.verificationStatus,
          createdAt: sellers.createdAt,
        })
        .from(sellers);

      const sellerIds = sellerList.map((s) => s.id);
      for (const seller of sellerList) {
        sellerEmails.add(seller.email.toLowerCase());
      }

      // 한 번에 모든 셀러의 마켓 정보 조회 (N+1 방지)
      const marketData =
        sellerIds.length > 0
          ? await db
              .select({
                sellerId: marketSellers.sellerId,
                market: {
                  id: markets.id,
                  tag: markets.tag,
                  country: markets.country,
                  status: markets.status,
                  isActive: markets.isActive,
                },
              })
              .from(marketSellers)
              .leftJoin(markets, eq(marketSellers.marketId, markets.id))
              .where(inArray(marketSellers.sellerId, sellerIds))
          : [];

      const marketsBySellerId = new Map<string, MarketInfo[]>();
      for (const row of marketData) {
        if (!row.market?.id) continue;
        const list = marketsBySellerId.get(row.sellerId) ?? [];
        list.push({
          id: row.market.id,
          tag: row.market.tag,
          country: row.market.country,
          status: row.market.status,
          isActive: row.market.isActive,
        });
        marketsBySellerId.set(row.sellerId, list);
      }

      for (const seller of sellerList) {
        const sellerMarkets = marketsBySellerId.get(seller.id) ?? [];
        sellerMap.set(seller.email.toLowerCase(), {
          id: seller.id,
          realName: seller.realName,
          email: seller.email,
          phoneNumber: seller.phoneNumber,
          country: seller.country,
          status: seller.status,
          verificationStatus: seller.verificationStatus,
          createdAt: String(seller.createdAt),
          markets: sellerMarkets,
        });
      }
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.warn("sellers 테이블 조회 실패:", error);
      }
    }

    // 사용자 데이터를 변환
    let sellerCount = 0;
    let buyerCount = 0;
    let dummyCount = 0;
    
    const users: UserAccount[] = allAuthUsers.map((user) => {
      const userMetadata = user.user_metadata || {};
      const email = user.email || "";
      const emailLower = email.toLowerCase();

      // 더미 계정 확인: @dummy.com 이메일
      const isDummy = emailLower.endsWith("@dummy.com");

      // 역할 확인: sellers 테이블에 이메일이 있으면 셀러, 없으면 바이어
      const isSeller = sellerEmails.has(emailLower);
      const sellerInfo = isSeller ? sellerMap.get(emailLower) : undefined;
      
      if (isDummy) {
        dummyCount++;
      } else if (isSeller) {
        sellerCount++;
      } else {
        buyerCount++;
      }

      // 소셜 로그인 정보 추출
      const appMetadata = user.app_metadata || {};
      const providers = appMetadata.providers || [];
      const primaryProvider =
        appMetadata.provider || (providers.length > 0 ? providers[0] : null);
      // 소셜 로그인 판단: providers에 email이 없거나, email만 있는 경우가 아닌 경우
      const isSocialLogin = providers.length > 0 && providers.some((p: string) => p !== "email");

      // 활성화 상태: banned_until이 null이거나 과거 날짜면 활성화
      const bannedUntil = (user as { banned_until?: string | null }).banned_until;
      const now = new Date().toISOString();
      const isActive =
        bannedUntil === null ||
        bannedUntil === undefined ||
        (bannedUntil && new Date(bannedUntil) < new Date(now));

      const result: UserAccount = {
        id: user.id,
        email: email,
        email_confirmed_at: user.email_confirmed_at ?? null,
        phone: user.phone ?? null,
        phone_confirmed_at: user.phone_confirmed_at ?? null,
        created_at: user.created_at ? new Date(user.created_at).toISOString() : "",
        updated_at: user.updated_at ? new Date(user.updated_at).toISOString() : "",
        last_sign_in_at: user.last_sign_in_at
          ? new Date(user.last_sign_in_at).toISOString()
          : null,
        user_metadata: userMetadata,
        app_metadata: appMetadata,
        is_active: !!isActive,
        is_seller: isSeller && !isDummy,
        is_buyer: !isSeller && !isDummy,
        is_dummy: isDummy,
        auth_providers: providers,
        primary_provider: primaryProvider,
        is_social_login: isSocialLogin,
        seller_info: sellerInfo,
      };
      return result;
    });

    return users;
  } catch (error: unknown) {
    if (process.env.NODE_ENV === "development") {
      console.error("사용자 목록 조회 실패:", error);
    }
    return [];
  }
}

/**
 * 셀러 계정만 조회
 */
export async function getSellerAccounts(): Promise<UserAccount[]> {
  const allUsers = await getAllUsers();
  return allUsers.filter((user) => user.is_seller);
}

/**
 * 바이어 계정만 조회
 */
export async function getBuyerAccounts(): Promise<UserAccount[]> {
  const allUsers = await getAllUsers();
  return allUsers.filter((user) => user.is_buyer);
}

/**
 * 더미 계정만 조회 (@dummy.com)
 */
export async function getDummyAccounts(): Promise<UserAccount[]> {
  const allUsers = await getAllUsers();
  return allUsers.filter((user) => user.is_dummy);
}

/**
 * 특정 사용자 계정 조회
 */
export async function getUserById(userId: string): Promise<UserAccount | null> {
  await requirePermission("accounts", "read");
  try {
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);

    if (error || !data?.user) {
      console.error("사용자 조회 오류:", error);
      return null;
    }

    const user = data.user;
    const userMetadata = user.user_metadata || {};
    const email = user.email || "";

    let sellerInfo: SellerInfo | undefined;

    // sellers 테이블에서 셀러 정보 조회
    try {
      const [sellerData] = await db
        .select({
          id: sellers.id,
          realName: sellers.realName,
          email: sellers.email,
          phoneNumber: sellers.phoneNumber,
          country: sellers.country,
          status: sellers.status,
          verificationStatus: sellers.verificationStatus,
          createdAt: sellers.createdAt,
        })
        .from(sellers)
        .where(eq(sellers.email, email))
        .limit(1);

      if (sellerData) {
        // 마켓 정보 조회
        const marketData = await db
          .select({
            marketId: marketSellers.marketId,
            market: {
              id: markets.id,
              tag: markets.tag,
              country: markets.country,
              status: markets.status,
              isActive: markets.isActive,
            },
          })
          .from(marketSellers)
          .leftJoin(markets, eq(marketSellers.marketId, markets.id))
          .where(eq(marketSellers.sellerId, sellerData.id));

        const sellerMarkets: MarketInfo[] = marketData
          .filter((m) => m.market)
          .map((m) => ({
            id: m.market!.id,
            tag: m.market!.tag,
            country: m.market!.country,
            status: m.market!.status,
            isActive: m.market!.isActive,
          }));

        sellerInfo = {
          id: sellerData.id,
          realName: sellerData.realName,
          email: sellerData.email,
          phoneNumber: sellerData.phoneNumber,
          country: sellerData.country,
          status: sellerData.status,
          verificationStatus: sellerData.verificationStatus,
          createdAt: String(sellerData.createdAt),
          markets: sellerMarkets,
        };
      }
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.warn("sellers 테이블 조회 실패:", error);
      }
    }

    // 소셜 로그인 정보 추출
    const appMetadata = user.app_metadata || {};
    const providers = appMetadata.providers || [];
    const primaryProvider = appMetadata.provider || (providers.length > 0 ? providers[0] : null);
    const isSocialLogin = providers.length > 0 && providers.some((p: string) => p !== "email");

    // 활성화 상태
    const bannedUntil = (user as { banned_until?: string | null }).banned_until;
    const now = new Date().toISOString();
    const isActive =
      bannedUntil === null ||
      bannedUntil === undefined ||
      (bannedUntil && new Date(bannedUntil) < new Date(now));

    const isDummy = email.toLowerCase().endsWith("@dummy.com");
    const isSeller = !!sellerInfo;

    return {
      id: user.id,
      email: email,
      email_confirmed_at: user.email_confirmed_at ?? null,
      phone: user.phone ?? null,
      phone_confirmed_at: user.phone_confirmed_at ?? null,
      created_at: user.created_at ? new Date(user.created_at).toISOString() : "",
      updated_at: user.updated_at ? new Date(user.updated_at).toISOString() : "",
      last_sign_in_at: user.last_sign_in_at ? new Date(user.last_sign_in_at).toISOString() : null,
      user_metadata: userMetadata,
      app_metadata: appMetadata,
      is_active: !!isActive,
      is_seller: isSeller && !isDummy,
      is_buyer: !isSeller && !isDummy,
      is_dummy: isDummy,
      auth_providers: providers,
      primary_provider: primaryProvider,
      is_social_login: isSocialLogin,
      seller_info: sellerInfo,
    };
  } catch (error: any) {
    console.error("사용자 조회 실패:", error);
    return null;
  }
}
