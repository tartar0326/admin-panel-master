"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { markets, marketSettlements, marketBankAccounts } from "@drizzle/schemas";
import { desc, eq, and } from "drizzle-orm";

/**
 * 정산 관리 - 국가별 마켓 정산 정보 조회 (N+1 쿼리 최적화)
 */
export async function getSettlementsByCountry(country: "KR" | "VN") {
  await requirePermission("settlements", "read");
  
  // 입력 검증 강화
  if (!country || !["KR", "VN"].includes(country)) {
    throw new Error(`Invalid country code: ${country}. Must be KR or VN.`);
  }

  try {
    // JOIN을 사용하여 N+1 쿼리 문제 해결
    const marketsWithSettlements = await db
      .select({
        // Markets 정보
        id: markets.id,
        tag: markets.tag,
        descriptions: markets.descriptions,
        country: markets.country,
        isActive: markets.isActive,
        createdAt: markets.createdAt,
        updatedAt: markets.updatedAt,
        // Settlement 정보
        settlementId: marketSettlements.marketId,
        payoutSchedule: marketSettlements.payoutSchedule,
        minimumPayoutAmount: marketSettlements.minimumPayoutAmount,
        settlementAccountNumber: marketSettlements.accountNumber,
        settlementAccountHolder: marketSettlements.accountHolder,
        // Bank Account 정보
        bankAccountId: marketBankAccounts.id,
        bankName: marketBankAccounts.bankName,
        bankAccountNumber: marketBankAccounts.accountNumber,
        accountHolderName: marketBankAccounts.accountHolderName,
        verificationStatus: marketBankAccounts.verificationStatus,
        isPrimary: marketBankAccounts.isPrimary,
        bankIsActive: marketBankAccounts.isActive,
      })
      .from(markets)
      .leftJoin(marketSettlements, eq(markets.id, marketSettlements.marketId))
      .leftJoin(marketBankAccounts, eq(markets.id, marketBankAccounts.marketId))
      .where(and(eq(markets.country, country), eq(markets.isActive, true)))
      .orderBy(desc(markets.createdAt));

    // 데이터 그룹핑 및 구조화
    const marketMap = new Map();
    
    for (const row of marketsWithSettlements) {
      const marketId = row.id;
      
      if (!marketMap.has(marketId)) {
        marketMap.set(marketId, {
          id: row.id,
          tag: row.tag,
          descriptions: row.descriptions,
          country: row.country,
          isActive: row.isActive,
          created_at: row.createdAt,
          updated_at: row.updatedAt,
          market_settlements: [],
          market_bank_accounts: [],
        });
      }
      
      const market = marketMap.get(marketId);
      
      // Settlement 정보 추가 (중복 제거)
      if (row.settlementId && !market.market_settlements.some((s: any) => s.marketId === row.settlementId)) {
        market.market_settlements.push({
          marketId: row.settlementId,
          payout_schedule: row.payoutSchedule,
          minimum_payout_amount: row.minimumPayoutAmount,
          account_number: row.settlementAccountNumber,
          account_holder: row.settlementAccountHolder,
        });
      }
      
      // Bank Account 정보 추가 (중복 제거)
      if (row.bankAccountId && !market.market_bank_accounts.some((acc: any) => acc.id === row.bankAccountId)) {
        market.market_bank_accounts.push({
          id: row.bankAccountId,
          bank_name: row.bankName,
          account_number: row.bankAccountNumber,
          account_holder_name: row.accountHolderName,
          verification_status: row.verificationStatus,
          is_primary: row.isPrimary,
          is_active: row.bankIsActive,
        });
      }
    }

    const result = Array.from(marketMap.values());
    
    // 감사 로그 추가
    console.log(`[AUDIT] 정산 정보 조회 - 국가: ${country}, 조회된 마켓 수: ${result.length}, 시각: ${new Date().toISOString()}`);
    
    return result;
  } catch (error) {
    // 에러 로깅 강화
    console.error(`[ERROR] 정산 정보 조회 실패 - 국가: ${country}, 오류:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });
    
    // 구체적인 에러 정보 제공
    if (error instanceof Error) {
      throw new Error(`정산 정보 조회 실패 (${country}): ${error.message}`);
    }
    throw new Error(`정산 정보 조회 실패 (${country}): 알 수 없는 오류`);
  }
}

/**
 * 모든 마켓의 정산 정보 조회 (N+1 쿼리 최적화)
 */
export async function getAllSettlements() {
  await requirePermission("settlements", "read");
  
  try {
    // JOIN을 사용하여 N+1 쿼리 문제 해결
    const marketsWithSettlements = await db
      .select({
        // Markets 정보
        id: markets.id,
        tag: markets.tag,
        descriptions: markets.descriptions,
        country: markets.country,
        isActive: markets.isActive,
        createdAt: markets.createdAt,
        updatedAt: markets.updatedAt,
        // Settlement 정보
        settlementId: marketSettlements.marketId,
        payoutSchedule: marketSettlements.payoutSchedule,
        minimumPayoutAmount: marketSettlements.minimumPayoutAmount,
        settlementAccountNumber: marketSettlements.accountNumber,
        settlementAccountHolder: marketSettlements.accountHolder,
        // Bank Account 정보
        bankAccountId: marketBankAccounts.id,
        bankName: marketBankAccounts.bankName,
        bankAccountNumber: marketBankAccounts.accountNumber,
        accountHolderName: marketBankAccounts.accountHolderName,
        verificationStatus: marketBankAccounts.verificationStatus,
        isPrimary: marketBankAccounts.isPrimary,
        bankIsActive: marketBankAccounts.isActive,
      })
      .from(markets)
      .leftJoin(marketSettlements, eq(markets.id, marketSettlements.marketId))
      .leftJoin(marketBankAccounts, eq(markets.id, marketBankAccounts.marketId))
      .where(eq(markets.isActive, true))
      .orderBy(desc(markets.createdAt));

    // 데이터 그룹핑 및 구조화
    const marketMap = new Map();
    
    for (const row of marketsWithSettlements) {
      const marketId = row.id;
      
      if (!marketMap.has(marketId)) {
        marketMap.set(marketId, {
          id: row.id,
          tag: row.tag,
          descriptions: row.descriptions,
          country: row.country,
          isActive: row.isActive,
          created_at: row.createdAt,
          updated_at: row.updatedAt,
          market_settlements: [],
          market_bank_accounts: [],
        });
      }
      
      const market = marketMap.get(marketId);
      
      // Settlement 정보 추가 (중복 제거)
      if (row.settlementId && !market.market_settlements.some((s: any) => s.marketId === row.settlementId)) {
        market.market_settlements.push({
          marketId: row.settlementId,
          payout_schedule: row.payoutSchedule,
          minimum_payout_amount: row.minimumPayoutAmount,
          account_number: row.settlementAccountNumber,
          account_holder: row.settlementAccountHolder,
        });
      }
      
      // Bank Account 정보 추가 (중복 제거)
      if (row.bankAccountId && !market.market_bank_accounts.some((acc: any) => acc.id === row.bankAccountId)) {
        market.market_bank_accounts.push({
          id: row.bankAccountId,
          bank_name: row.bankName,
          account_number: row.bankAccountNumber,
          account_holder_name: row.accountHolderName,
          verification_status: row.verificationStatus,
          is_primary: row.isPrimary,
          is_active: row.bankIsActive,
        });
      }
    }

    const result = Array.from(marketMap.values());
    
    // 감사 로그 추가
    console.log(`[AUDIT] 전체 정산 정보 조회 - 조회된 마켓 수: ${result.length}, 시각: ${new Date().toISOString()}`);
    
    return result;
  } catch (error) {
    // 에러 로깅 강화
    console.error(`[ERROR] 전체 정산 정보 조회 실패:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });
    
    // 구체적인 에러 정보 제공
    if (error instanceof Error) {
      throw new Error(`전체 정산 정보 조회 실패: ${error.message}`);
    }
    throw new Error('전체 정산 정보 조회 실패: 알 수 없는 오류');
  }
}

/**
 * 특정 마켓의 정산 정보 상세 조회 (데이터 무결성 검증 강화)
 */
export async function getMarketSettlementDetail(marketId: string) {
  await requirePermission("settlements", "read");
  
  // 입력 검증 강화
  if (!marketId || typeof marketId !== 'string' || marketId.trim() === '') {
    throw new Error('유효하지 않은 마켓 ID입니다.');
  }

  try {
    // market_business_info 스키마 임포트
    const { marketBusinessInfo } = await import("@drizzle/schemas");
    
    // JOIN을 사용하여 한 번의 쿼리로 모든 정보 조회
    const marketDetails = await db
      .select({
        // Markets 정보
        id: markets.id,
        tag: markets.tag,
        descriptions: markets.descriptions,
        country: markets.country,
        isActive: markets.isActive,
        createdAt: markets.createdAt,
        updatedAt: markets.updatedAt,
        // Settlement 정보
        settlementId: marketSettlements.marketId,
        payoutSchedule: marketSettlements.payoutSchedule,
        minimumPayoutAmount: marketSettlements.minimumPayoutAmount,
        settlementAccountNumber: marketSettlements.accountNumber,
        settlementAccountHolder: marketSettlements.accountHolder,
        // Bank Account 정보
        bankAccountId: marketBankAccounts.id,
        bankName: marketBankAccounts.bankName,
        bankAccountNumber: marketBankAccounts.accountNumber,
        accountHolderName: marketBankAccounts.accountHolderName,
        verificationStatus: marketBankAccounts.verificationStatus,
        isPrimary: marketBankAccounts.isPrimary,
        bankIsActive: marketBankAccounts.isActive,
        // Business Info
        businessType: marketBusinessInfo.businessType,
        businessName: marketBusinessInfo.businessName,
        representativeName: marketBusinessInfo.representativeName,
        email: marketBusinessInfo.email,
        phone: marketBusinessInfo.phone,
        address: marketBusinessInfo.address,
        detailedAddress: marketBusinessInfo.detailedAddress,
        taxCode: marketBusinessInfo.taxCode,
        taxType: marketBusinessInfo.taxType,
        ecommerceCode: marketBusinessInfo.ecommerceCode,
        businessUpdatedAt: marketBusinessInfo.updatedAt,
      })
      .from(markets)
      .leftJoin(marketSettlements, eq(markets.id, marketSettlements.marketId))
      .leftJoin(marketBankAccounts, eq(markets.id, marketBankAccounts.marketId))
      .leftJoin(marketBusinessInfo, eq(markets.id, marketBusinessInfo.id))
      .where(eq(markets.id, marketId));

    if (marketDetails.length === 0) {
      console.warn(`[WARNING] 마켓 정보를 찾을 수 없음 - ID: ${marketId}, 시각: ${new Date().toISOString()}`);
      return null;
    }

    // 첫 번째 행에서 마켓 기본 정보 추출
    const firstRow = marketDetails[0];
    
    // 데이터 무결성 검증
    if (!firstRow.isActive) {
      console.warn(`[WARNING] 비활성 마켓 접근 시도 - ID: ${marketId}, 시각: ${new Date().toISOString()}`);
    }

    // 정산 정보 구조화 (중복 제거)
    const settlements = marketDetails
      .filter(row => row.settlementId)
      .reduce((acc, row) => {
        if (!acc.some(s => s.id === row.settlementId)) {
          acc.push({
            id: row.settlementId,
            payout_schedule: row.payoutSchedule,
            minimum_payout_amount: row.minimumPayoutAmount,
            account_number: row.settlementAccountNumber,
            account_holder: row.settlementAccountHolder,
          });
        }
        return acc;
      }, [] as any[]);

    // 은행 계좌 정보 구조화 (중복 제거)
    const bankAccounts = marketDetails
      .filter(row => row.bankAccountId)
      .reduce((acc, row) => {
        if (!acc.some(acc => acc.id === row.bankAccountId)) {
          acc.push({
            id: row.bankAccountId,
            bank_name: row.bankName,
            account_number: row.bankAccountNumber,
            account_holder_name: row.accountHolderName,
            verification_status: row.verificationStatus,
            is_primary: row.isPrimary,
            is_active: row.bankIsActive,
          });
        }
        return acc;
      }, [] as any[]);

    // 사업자 정보 구조화
    const businessInfo = firstRow.businessType ? [{
      id: firstRow.id,
      businessType: firstRow.businessType,
      businessName: firstRow.businessName,
      representativeName: firstRow.representativeName,
      email: firstRow.email,
      phone: firstRow.phone,
      address: firstRow.address,
      detailedAddress: firstRow.detailedAddress,
      taxCode: firstRow.taxCode,
      taxType: firstRow.taxType,
      ecommerceCode: firstRow.ecommerceCode,
      updatedAt: firstRow.businessUpdatedAt,
    }] : [];

    const result = {
      id: firstRow.id,
      tag: firstRow.tag,
      descriptions: firstRow.descriptions,
      country: firstRow.country,
      isActive: firstRow.isActive,
      created_at: firstRow.createdAt,
      updated_at: firstRow.updatedAt,
      market_settlements: settlements,
      market_bank_accounts: bankAccounts,
      market_business_info: businessInfo,
    };

    // 감사 로그 추가
    console.log(`[AUDIT] 마켓 정산 상세 조회 - ID: ${marketId}, 정산정보: ${settlements.length}개, 계좌정보: ${bankAccounts.length}개, 시각: ${new Date().toISOString()}`);

    return result;
  } catch (error) {
    // 에러 로깅 강화
    console.error(`[ERROR] 마켓 정산 상세 조회 실패 - ID: ${marketId}:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    });
    
    // 구체적인 에러 정보 제공
    if (error instanceof Error) {
      throw new Error(`마켓 정산 상세 조회 실패 (${marketId}): ${error.message}`);
    }
    throw new Error(`마켓 정산 상세 조회 실패 (${marketId}): 알 수 없는 오류`);
  }
}
