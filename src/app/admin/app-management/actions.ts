"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { normalizeRows } from "@/lib/normalize";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

// 바이어(customer) 대량 생성 (Auth 사용 - 외래 키 제약 조건 때문에 필요)
export async function createBulkBuyers(
  buyers: Array<{
    name: string;
    country: "KR" | "VN";
  }>
) {
  await requirePermission("app_management", "create");
  try {
    const results = [];

    for (const buyer of buyers) {
      const language = buyer.country === "KR" ? "ko" : "vi";
      const currency = buyer.country === "KR" ? "KRW" : "VND";
      // 랜덤 이메일 생성 (이름과 무관하게)
      const randomId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const email = `buyer-${randomId}@dummy.com`;
      // 간단한 비밀번호 생성 (조작용이므로 간단하게)
      const password = `dummy${Date.now()}${Math.random().toString(36).substring(7)}`;

      try {
        // 1. Supabase Auth로 사용자 생성 (외래 키 제약 조건을 만족하기 위해)
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: email,
          password: password,
          email_confirm: true, // 이메일 확인 건너뛰기
          user_metadata: {
            role: "customer",
            name: buyer.name, // 이름은 metadata에 저장
          },
        });

        if (authError) {
          console.error(`바이어 ${buyer.name} Auth 생성 오류:`, authError);
          results.push({
            success: false,
            name: buyer.name,
            error: authError.message || "Auth 사용자 생성 실패",
          });
          continue;
        }

        if (!authData.user) {
          results.push({
            success: false,
            name: buyer.name,
            error: "Auth 사용자 생성 실패 (user 데이터 없음)",
          });
          continue;
        }

        // 2. profiles 테이블에 추가 (customer는 트리거에서 자동 삽입되지 않으므로 수동 추가)
        try {
          await db.execute(sql`
            INSERT INTO profiles (id, email, role, country, language, currency, created_at, updated_at)
            VALUES (
              ${authData.user.id}::uuid,
              ${email},
              'customer'::app_role,
              ${buyer.country}::country,
              ${language}::language,
              ${currency}::currency,
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
              email = ${email},
              country = ${buyer.country}::country,
              language = ${language}::language,
              currency = ${currency}::currency,
              updated_at = NOW()
          `);

          // 3. customers 테이블에도 추가 (market_followers, reviews, wishlist가 customers를 참조)
          await db.execute(sql`
            INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
            VALUES (
              ${authData.user.id}::uuid,
              ${buyer.name},
              '{}'::jsonb,
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
              display_name = ${buyer.name},
              updated_at = NOW()
          `);

          results.push({ success: true, name: buyer.name, userId: authData.user.id, email });
        } catch (profileError: any) {
          console.error(`바이어 ${buyer.name} profiles/customers 삽입 오류:`, profileError);
          // Auth 사용자는 생성되었으므로 삭제 시도
          try {
            await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
          } catch (deleteError) {
            console.error("Auth 사용자 삭제 실패:", deleteError);
          }
          results.push({
            success: false,
            name: buyer.name,
            error: `Profiles/Customers 삽입 실패: ${profileError.message}`,
          });
        }
      } catch (error: any) {
        console.error(`바이어 ${buyer.name} 생성 오류:`, error);
        results.push({
          success: false,
          name: buyer.name,
          error: error.message || "알 수 없는 오류",
        });
      }
    }

    revalidatePath("/admin/app-management");
    return {
      success: true,
      results,
      successCount: results.filter((r) => r.success).length,
      failCount: results.filter((r) => !r.success).length,
    };
  } catch (error: any) {
    console.error("대량 바이어 생성 오류:", error);
    return { success: false, error: error.message };
  }
}

// 바이어(customer) 계정 생성 (Supabase Auth + profiles) - 기존 단일 생성
export async function createBuyer(data: {
  email: string;
  password: string;
  country: "KR" | "VN";
  language?: string;
  currency?: string;
}) {
  await requirePermission("app_management", "create");
  try {
    const language = data.language || (data.country === "KR" ? "ko" : "vi");
    const currency = data.currency || (data.country === "KR" ? "KRW" : "VND");

    // Supabase Auth로 사용자 생성 (customer는 트리거에서 early exit하므로 metadata 간소화)
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true, // 이메일 확인 건너뛰기
      user_metadata: {
        role: "customer", // 트리거에서 customer는 바로 통과
      },
    });

    if (authError) {
      console.error("Auth 사용자 생성 오류:", authError);
      return { success: false, error: authError.message };
    }

    if (!authData.user) {
      return { success: false, error: "사용자 생성에 실패했습니다." };
    }

    // customer role은 트리거에서 profiles에 자동 삽입되지 않으므로 수동으로 추가
    try {
      await db.execute(sql`
        INSERT INTO profiles (id, email, role, country, language, currency, created_at, updated_at)
        VALUES (
          ${authData.user.id}::uuid,
          ${data.email},
          'customer'::app_role,
          ${data.country}::country,
          ${language}::language,
          ${currency}::currency,
          NOW(),
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          email = ${data.email},
          country = ${data.country}::country,
          language = ${language}::language,
          currency = ${currency}::currency,
          updated_at = NOW()
      `);

      // customers 테이블에도 추가 (market_followers, reviews, wishlist가 customers를 참조)
      const displayName = data.email.replace("@dummy.com", "").split("@")[0] || "User";
      await db.execute(sql`
        INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
        VALUES (
          ${authData.user.id}::uuid,
          ${displayName},
          '{}'::jsonb,
          NOW(),
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          display_name = ${displayName},
          updated_at = NOW()
      `);
    } catch (profileError: any) {
      console.error("Profiles/Customers 삽입 오류:", profileError);
      // Auth 사용자는 생성되었으므로 삭제하지 않고 진행
      // 이미 존재하는 경우도 있으므로 무시
    }

    revalidatePath("/admin/app-management");
    return { success: true, userId: authData.user.id };
  } catch (error: any) {
    console.error("바이어 생성 오류:", error);
    return { success: false, error: error.message || "바이어 생성에 실패했습니다." };
  }
}

// 바이어 삭제
export async function deleteBuyer(buyerId: string) {
  await requirePermission("app_management", "delete");
  try {
    // customers 테이블에서 먼저 삭제 (market_followers, reviews, wishlist의 외래 키 때문에)
    // CASCADE로 자동 삭제되거나, 수동으로 관련 레코드 삭제 후 customers 삭제
    await db.execute(sql`DELETE FROM customers WHERE id = ${buyerId}::uuid`);

    // profiles 테이블에서 삭제
    await db.execute(sql`DELETE FROM profiles WHERE id = ${buyerId}::uuid`);

    // Supabase Auth에서 삭제
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(buyerId);

    if (authError) {
      console.error("Auth 사용자 삭제 오류:", authError);
      // profiles와 customers는 삭제되었으므로 계속 진행
    }

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("바이어 삭제 오류:", error);
    return { success: false, error: error.message || "바이어 삭제에 실패했습니다." };
  }
}

// 마켓 팔로우 추가
export async function addMarketFollow(buyerId: string, marketId: string) {
  await requirePermission("app_management", "create");
  try {
    // customer_id가 customers 테이블에 존재하는지 확인
    const customerCheck = await db.execute(sql`
      SELECT id FROM customers WHERE id = ${buyerId}::uuid
    `);

    const customerRows = normalizeRows<{ id?: string }>(customerCheck);
    if (customerRows.length === 0) {
      const profileCheck = await db.execute(sql`
        SELECT email, country FROM profiles WHERE id = ${buyerId}::uuid
      `);
      const profileRows = normalizeRows<{ email?: string }>(profileCheck);
      if (profileRows.length > 0) {
        const profile = profileRows[0];
        const displayName = profile.email?.replace("@dummy.com", "").split("@")[0] || "User";
        await db.execute(sql`
          INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
          VALUES (
            ${buyerId}::uuid,
            ${displayName},
            '{}'::jsonb,
            NOW(),
            NOW()
          )
          ON CONFLICT (id) DO NOTHING
        `);
      } else {
        return {
          success: false,
          error: "바이어가 존재하지 않습니다. 먼저 바이어를 생성해주세요.",
        };
      }
    }

    const existing = await db.execute(sql`
      SELECT id FROM market_followers 
      WHERE customer_id = ${buyerId}::uuid AND market_id = ${BigInt(marketId)}
    `);
    const rows = normalizeRows(existing);
    if (rows.length > 0) {
      return { success: false, error: "이미 팔로우 중입니다." };
    }

    await db.execute(sql`
      INSERT INTO market_followers (id, customer_id, market_id, created_at)
      VALUES (generate_snowflake(now()), ${buyerId}::uuid, ${BigInt(marketId)}, NOW())
    `);

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("팔로우 추가 오류:", error);
    return { success: false, error: error.message || "팔로우 추가에 실패했습니다." };
  }
}

// 마켓 팔로우 삭제
export async function removeMarketFollow(followId: string) {
  await requirePermission("app_management", "delete");
  try {
    await db.execute(sql`
      DELETE FROM market_followers WHERE id = ${BigInt(followId)}
    `);

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("팔로우 삭제 오류:", error);
    return { success: false, error: error.message || "팔로우 삭제에 실패했습니다." };
  }
}

// 리뷰 추가
export async function addReview(data: {
  buyerId: string;
  productId: string;
  rating: number;
  content: string;
  images?: string[];
}) {
  await requirePermission("app_management", "create");
  try {
    // customer_id가 customers 테이블에 존재하는지 확인
    const customerCheck = await db.execute(sql`
      SELECT id FROM customers WHERE id = ${data.buyerId}::uuid
    `);

    const customerRows = normalizeRows<{ id?: string }>(customerCheck);
    if (customerRows.length === 0) {
      const profileCheck = await db.execute(sql`
        SELECT email, country FROM profiles WHERE id = ${data.buyerId}::uuid
      `);
      const profileRows = normalizeRows<{ email?: string }>(profileCheck);
      if (profileRows.length > 0) {
        const profile = profileRows[0];
        const displayName = profile.email?.replace("@dummy.com", "").split("@")[0] || "User";
        await db.execute(sql`
          INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
          VALUES (
            ${data.buyerId}::uuid,
            ${displayName},
            '{}'::jsonb,
            NOW(),
            NOW()
          )
          ON CONFLICT (id) DO NOTHING
        `);
      } else {
        return {
          success: false,
          error: "바이어가 존재하지 않습니다. 먼저 바이어를 생성해주세요.",
        };
      }
    }

    const images = data.images || [];

    await db.execute(sql`
      INSERT INTO reviews (id, customer_id, product_id, rating, content, images, meta, is_hidden, created_at, updated_at)
      VALUES (
        generate_snowflake(now()),
        ${data.buyerId}::uuid,
        ${BigInt(data.productId)},
        ${data.rating},
        ${data.content},
        ${JSON.stringify(images)}::jsonb,
        '{}'::jsonb,
        false,
        NOW(),
        NOW()
      )
    `);

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("리뷰 추가 오류:", error);
    return { success: false, error: error.message || "리뷰 추가에 실패했습니다." };
  }
}

// 리뷰 삭제
export async function deleteReview(reviewId: string) {
  await requirePermission("app_management", "delete");
  try {
    await db.execute(sql`
      DELETE FROM reviews WHERE id = ${BigInt(reviewId)}
    `);

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("리뷰 삭제 오류:", error);
    return { success: false, error: error.message || "리뷰 삭제에 실패했습니다." };
  }
}

// 찜 추가
export async function addWishlist(buyerId: string, productId: string) {
  await requirePermission("app_management", "create");
  try {
    // customer_id가 customers 테이블에 존재하는지 확인
    const customerCheck = await db.execute(sql`
      SELECT id FROM customers WHERE id = ${buyerId}::uuid
    `);

    const customerRows = normalizeRows<{ id?: string }>(customerCheck);
    if (customerRows.length === 0) {
      const profileCheck = await db.execute(sql`
        SELECT email, country FROM profiles WHERE id = ${buyerId}::uuid
      `);
      const profileRows = normalizeRows<{ email?: string }>(profileCheck);
      if (profileRows.length > 0) {
        const profile = profileRows[0];
        const displayName = profile.email?.replace("@dummy.com", "").split("@")[0] || "User";
        await db.execute(sql`
          INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
          VALUES (
            ${buyerId}::uuid,
            ${displayName},
            '{}'::jsonb,
            NOW(),
            NOW()
          )
          ON CONFLICT (id) DO NOTHING
        `);
      } else {
        return {
          success: false,
          error: "바이어가 존재하지 않습니다. 먼저 바이어를 생성해주세요.",
        };
      }
    }

    const existing = await db.execute(sql`
      SELECT id FROM wishlist 
      WHERE customer_id = ${buyerId}::uuid AND product_id = ${BigInt(productId)}
    `);
    const rows = normalizeRows(existing);
    if (rows.length > 0) {
      return { success: false, error: "이미 찜한 상품입니다." };
    }

    await db.execute(sql`
      INSERT INTO wishlist (id, customer_id, product_id, created_at, updated_at)
      VALUES (generate_snowflake(now()), ${buyerId}::uuid, ${BigInt(productId)}, NOW(), NOW())
    `);

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("찜 추가 오류:", error);
    return { success: false, error: error.message || "찜 추가에 실패했습니다." };
  }
}

// 찜 삭제
export async function removeWishlist(wishlistId: string) {
  await requirePermission("app_management", "delete");
  try {
    await db.execute(sql`
      DELETE FROM wishlist WHERE id = ${BigInt(wishlistId)}
    `);

    revalidatePath("/admin/app-management");
    return { success: true };
  } catch (error: any) {
    console.error("찜 삭제 오류:", error);
    return { success: false, error: error.message || "찜 삭제에 실패했습니다." };
  }
}

// 대량 팔로우 추가 (여러 바이어가 한 마켓을 팔로우)
export async function bulkAddFollows(buyerIds: string[], marketId: string) {
  await requirePermission("app_management", "create");
  try {
    let successCount = 0;
    let skipCount = 0;

    for (const buyerId of buyerIds) {
      const customerCheck = await db.execute(sql`
        SELECT id FROM customers WHERE id = ${buyerId}::uuid
      `);
      const customerRows = normalizeRows<{ id?: string }>(customerCheck);
      if (customerRows.length === 0) {
        const profileCheck = await db.execute(sql`
          SELECT email, country FROM profiles WHERE id = ${buyerId}::uuid
        `);
        const profileRows = normalizeRows<{ email?: string }>(profileCheck);
        if (profileRows.length > 0) {
          const profile = profileRows[0];
          const displayName = profile.email?.replace("@dummy.com", "").split("@")[0] || "User";
          await db.execute(sql`
            INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
            VALUES (
              ${buyerId}::uuid,
              ${displayName},
              '{}'::jsonb,
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO NOTHING
          `);
        } else {
          skipCount++;
          continue;
        }
      }

      const existing = await db.execute(sql`
        SELECT id FROM market_followers 
        WHERE customer_id = ${buyerId}::uuid AND market_id = ${BigInt(marketId)}
      `);
      const rows = normalizeRows(existing);
      if (rows.length > 0) {
        skipCount++;
        continue;
      }

      await db.execute(sql`
        INSERT INTO market_followers (id, customer_id, market_id, created_at)
        VALUES (generate_snowflake(now()), ${buyerId}::uuid, ${BigInt(marketId)}, NOW())
      `);
      successCount++;
    }

    revalidatePath("/admin/app-management");
    return { success: true, successCount, skipCount };
  } catch (error: any) {
    console.error("대량 팔로우 추가 오류:", error);
    return { success: false, error: error.message };
  }
}

// 대량 찜 추가 (여러 바이어가 한 상품을 찜)
export async function bulkAddWishlist(buyerIds: string[], productId: string) {
  await requirePermission("app_management", "create");
  try {
    let successCount = 0;
    let skipCount = 0;

    for (const buyerId of buyerIds) {
      const customerCheck = await db.execute(sql`
        SELECT id FROM customers WHERE id = ${buyerId}::uuid
      `);
      const customerRows = normalizeRows<{ id?: string }>(customerCheck);
      if (customerRows.length === 0) {
        const profileCheck = await db.execute(sql`
          SELECT email, country FROM profiles WHERE id = ${buyerId}::uuid
        `);
        const profileRows = normalizeRows<{ email?: string }>(profileCheck);
        if (profileRows.length > 0) {
          const profile = profileRows[0];
          const displayName = profile.email?.replace("@dummy.com", "").split("@")[0] || "User";
          await db.execute(sql`
            INSERT INTO customers (id, display_name, profile_image, created_at, updated_at)
            VALUES (
              ${buyerId}::uuid,
              ${displayName},
              '{}'::jsonb,
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO NOTHING
          `);
        } else {
          skipCount++;
          continue;
        }
      }

      const existing = await db.execute(sql`
        SELECT id FROM wishlist 
        WHERE customer_id = ${buyerId}::uuid AND product_id = ${BigInt(productId)}
      `);
      const rows = normalizeRows(existing);
      if (rows.length > 0) {
        skipCount++;
        continue;
      }

      await db.execute(sql`
        INSERT INTO wishlist (id, customer_id, product_id, created_at, updated_at)
        VALUES (generate_snowflake(now()), ${buyerId}::uuid, ${BigInt(productId)}, NOW(), NOW())
      `);
      successCount++;
    }

    revalidatePath("/admin/app-management");
    return { success: true, successCount, skipCount };
  } catch (error: any) {
    console.error("대량 찜 추가 오류:", error);
    return { success: false, error: error.message };
  }
}
