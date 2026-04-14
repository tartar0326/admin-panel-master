import { relations } from 'drizzle-orm/relations';
import {
  adCreditPayments,
  cartItems,
  categories,
  couponAnalytics,
  couponDownloadCodes,
  coupons,
  couponsDownloads,
  customerAddress,
  customers,
  customerServiceCodes,
  marketAdCreditLogs,
  marketAdCredits,
  marketAddress,
  marketBankAccounts,
  marketBusinessInfo,
  marketFollowers,
  marketInquiryInfo,
  marketNames,
  marketPublications,
  markets,
  marketSellers,
  marketSettlements,
  marketsExchangeRates,
  marketShippingInfo,
  marketVerificationRequests,
  orderProducts,
  orders,
  orderShippingEvents,
  orderShippingStatus,
  paymentDrafts,
  paymentEvents,
  payments,
  paymentTokens,
  payoutItems,
  payouts,
  productAnalytics,
  productCategories,
  productDescriptions,
  productMeasurements,
  productOptions,
  productOptionValues,
  productPublications,
  products,
  productsExchangeRates,
  productShippingInfo,
  productVariantOptions,
  productVariants,
  profiles,
  refundRequests,
  refunds,
  reviewHelpfulVote,
  reviewReports,
  reviews,
  sellers,
  settlementBanks,
  shippingCompanies,
  users,
  vnAddressMapping,
  wishlist,
} from './schemas';

export const refundRequestsRelations = relations(
  refundRequests,
  ({ one, many }) => ({
    approvedByUser: one(users, {
      fields: [refundRequests.approvedBy],
      references: [users.id],
      relationName: 'refundRequests_approvedBy_users_id',
    }),
    user: one(users, {
      fields: [refundRequests.userId],
      references: [users.id],
      relationName: 'refundRequests_user_users_id',
    }),
    order: one(orders, {
      fields: [refundRequests.orderId],
      references: [orders.id],
    }),
    payment: one(payments, {
      fields: [refundRequests.paymentId],
      references: [payments.id],
    }),
    rejectedByUser: one(users, {
      fields: [refundRequests.rejectedBy],
      references: [users.id],
      relationName: 'refundRequests_rejectedBy_users_id',
    }),
    refunds: many(refunds),
  }),
);

export const usersRelations = relations(users, ({ many }) => ({
  refundRequestsApprovedBy: many(refundRequests, {
    relationName: 'refundRequests_approvedBy_users_id',
  }),
  refundRequestsRejectedBy: many(refundRequests, {
    relationName: 'refundRequests_rejectedBy_users_id',
  }),
  refundRequests: many(refundRequests, {
    relationName: 'refundRequests_user_users_id',
  }),
  customers: many(customers),
  marketSettlements: many(marketSettlements),
  orders: many(orders),
  payments: many(payments),
  payouts: many(payouts),
  profiles: many(profiles),
  reviewReports: many(reviewReports),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
  paymentTokens: many(paymentTokens),
  cartItems: many(cartItems),
  couponsDownloads: many(couponsDownloads),
  customerAddresses: many(customerAddress),
  users: one(users, {
    fields: [customers.id],
    references: [users.id],
  }),
  marketFollowers: many(marketFollowers),
  paymentDrafts: many(paymentDrafts),
  reviewHelpfulVotes: many(reviewHelpfulVote),
  reviewReports: many(reviewReports),
  reviews: many(reviews),
  wishlists: many(wishlist),
  couponDownloadCodes: many(couponDownloadCodes),
  customerServiceCodes: many(customerServiceCodes),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  refundRequests: many(refundRequests),
  orderProducts: many(orderProducts),
  orderShippingStatuses: many(orderShippingStatus),
  market: one(markets, {
    fields: [orders.marketId],
    references: [markets.id],
  }),
  payment: one(payments, {
    fields: [orders.paymentId],
    references: [payments.id],
  }),
  users: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
}));

export const orderProductsRelations = relations(
  orderProducts,
  ({ one, many }) => ({
    coupon: one(coupons, {
      fields: [orderProducts.couponId],
      references: [coupons.id],
    }),
    market: one(markets, {
      fields: [orderProducts.marketId],
      references: [markets.id],
    }),
    order: one(orders, {
      fields: [orderProducts.orderId],
      references: [orders.id],
    }),
    product: one(products, {
      fields: [orderProducts.productId],
      references: [products.id],
    }),
    productVariant: one(productVariants, {
      fields: [orderProducts.variantId],
      references: [productVariants.id],
    }),
    orderShippingStatuses: many(orderShippingStatus),
    payoutItems: many(payoutItems),
  }),
);

export const paymentsRelations = relations(payments, ({ one, many }) => ({
  refundRequests: many(refundRequests),
  refunds: many(refunds),
  orders: many(orders),
  paymentEvents: many(paymentEvents),
  paymentDraft: one(paymentDrafts, {
    fields: [payments.paymentDraftId],
    references: [paymentDrafts.id],
  }),
  users: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),
}));

export const refundsRelations = relations(refunds, ({ one }) => ({
  payment: one(payments, {
    fields: [refunds.paymentId],
    references: [payments.id],
  }),
  refundRequest: one(refundRequests, {
    fields: [refunds.refundRequestId],
    references: [refundRequests.id],
  }),
}));

export const paymentTokensRelations = relations(paymentTokens, ({ one }) => ({
  customer: one(customers, {
    fields: [paymentTokens.customerId],
    references: [customers.id],
  }),
}));

export const adCreditPaymentsRelations = relations(
  adCreditPayments,
  ({ one }) => ({
    market: one(markets, {
      fields: [adCreditPayments.marketId],
      references: [markets.id],
    }),
  }),
);

export const marketsRelations = relations(markets, ({ many }) => ({
  adCreditPayments: many(adCreditPayments),
  marketsExchangeRates: many(marketsExchangeRates),
  couponAnalytics: many(couponAnalytics),
  coupons_issuedByMarketId: many(coupons, {
    relationName: 'coupons_issuedByMarketId_markets_id',
  }),
  coupons_targetMarketId: many(coupons, {
    relationName: 'coupons_targetMarketId_markets_id',
  }),
  marketAdCreditLogs: many(marketAdCreditLogs),
  marketAdCredits: many(marketAdCredits),
  marketAddresses: many(marketAddress),
  marketBankAccounts: many(marketBankAccounts),
  marketBusinessInfos: many(marketBusinessInfo),
  marketFollowers: many(marketFollowers),
  marketInquiryInfos: many(marketInquiryInfo),
  marketNames: many(marketNames),
  marketPublications: many(marketPublications),
  marketSellers: many(marketSellers),
  marketSettlements: many(marketSettlements),
  marketVerificationRequests: many(marketVerificationRequests),
  orderProducts: many(orderProducts),
  orders: many(orders),
  payouts: many(payouts),
  products: many(products),
  marketShippingInfos: many(marketShippingInfo),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  customer: one(customers, {
    fields: [cartItems.customerId],
    references: [customers.id],
  }),
  productVariant: one(productVariants, {
    fields: [cartItems.productVariantId],
    references: [productVariants.id],
  }),
}));

export const productVariantsRelations = relations(
  productVariants,
  ({ one, many }) => ({
    cartItems: many(cartItems),
    product: one(products, {
      fields: [productVariants.productId],
      references: [products.id],
    }),
    orderProducts: many(orderProducts),
    productAnalytics: many(productAnalytics),
    productVariantOptions: many(productVariantOptions),
  }),
);

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  category: one(categories, {
    fields: [categories.parent],
    references: [categories.id],
    relationName: 'categories_parent_categories_id',
  }),
  categories: many(categories, {
    relationName: 'categories_parent_categories_id',
  }),
  productCategories: many(productCategories),
}));

export const marketsExchangeRatesRelations = relations(
  marketsExchangeRates,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketsExchangeRates.marketId],
      references: [markets.id],
    }),
  }),
);

export const productCategoriesRelations = relations(
  productCategories,
  ({ one }) => ({
    category: one(categories, {
      fields: [productCategories.categoryId],
      references: [categories.id],
    }),
    product: one(products, {
      fields: [productCategories.productId],
      references: [products.id],
    }),
  }),
);

export const productsRelations = relations(products, ({ one, many }) => ({
  productCategories: many(productCategories),
  productVariants: many(productVariants),
  couponAnalytics: many(couponAnalytics),
  orderProducts: many(orderProducts),
  productAnalytics: many(productAnalytics),
  productDescriptions: many(productDescriptions),
  productMeasurements: many(productMeasurements),
  productOptions: many(productOptions),
  productPublications: many(productPublications),
  productShippingInfos: many(productShippingInfo),
  market: one(markets, {
    fields: [products.marketId],
    references: [markets.id],
  }),
  reviews: many(reviews),
  wishlists: many(wishlist),
  productsExchangeRates: many(productsExchangeRates),
}));

export const couponAnalyticsRelations = relations(
  couponAnalytics,
  ({ one }) => ({
    coupon: one(coupons, {
      fields: [couponAnalytics.couponId],
      references: [coupons.id],
    }),
    market: one(markets, {
      fields: [couponAnalytics.marketId],
      references: [markets.id],
    }),
    product: one(products, {
      fields: [couponAnalytics.productId],
      references: [products.id],
    }),
  }),
);

export const couponsRelations = relations(coupons, ({ one, many }) => ({
  couponAnalytics: many(couponAnalytics),
  market_issuedByMarketId: one(markets, {
    fields: [coupons.issuedByMarketId],
    references: [markets.id],
    relationName: 'coupons_issuedByMarketId_markets_id',
  }),
  market_targetMarketId: one(markets, {
    fields: [coupons.targetMarketId],
    references: [markets.id],
    relationName: 'coupons_targetMarketId_markets_id',
  }),
  couponsDownloads: many(couponsDownloads),
  orderProducts: many(orderProducts),
  couponDownloadCodes: many(couponDownloadCodes),
}));

export const couponsDownloadsRelations = relations(
  couponsDownloads,
  ({ one }) => ({
    coupon: one(coupons, {
      fields: [couponsDownloads.couponId],
      references: [coupons.id],
    }),
    customer: one(customers, {
      fields: [couponsDownloads.customerId],
      references: [customers.id],
    }),
    couponDownloadCode: one(couponDownloadCodes, {
      fields: [couponsDownloads.dlCodeId],
      references: [couponDownloadCodes.id],
    }),
  }),
);

export const couponDownloadCodesRelations = relations(
  couponDownloadCodes,
  ({ one, many }) => ({
    couponsDownloads: many(couponsDownloads),
    coupon: one(coupons, {
      fields: [couponDownloadCodes.couponId],
      references: [coupons.id],
    }),
    customer: one(customers, {
      fields: [couponDownloadCodes.usedBy],
      references: [customers.id],
    }),
  }),
);

export const customerAddressRelations = relations(
  customerAddress,
  ({ one, many }) => ({
    customer: one(customers, {
      fields: [customerAddress.customerId],
      references: [customers.id],
    }),
    vnAddressMapping: one(vnAddressMapping, {
      fields: [customerAddress.vnInternalMappingId],
      references: [vnAddressMapping.id],
    }),
    paymentDrafts: many(paymentDrafts),
  }),
);

export const vnAddressMappingRelations = relations(
  vnAddressMapping,
  ({ many }) => ({
    customerAddresses: many(customerAddress),
    marketAddresses: many(marketAddress),
  }),
);

export const marketAdCreditLogsRelations = relations(
  marketAdCreditLogs,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketAdCreditLogs.marketId],
      references: [markets.id],
    }),
  }),
);

export const marketAdCreditsRelations = relations(
  marketAdCredits,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketAdCredits.marketId],
      references: [markets.id],
    }),
  }),
);

export const marketAddressRelations = relations(
  marketAddress,
  ({ one, many }) => ({
    market: one(markets, {
      fields: [marketAddress.marketId],
      references: [markets.id],
    }),
    vnAddressMapping: one(vnAddressMapping, {
      fields: [marketAddress.vnInternalMappingId],
      references: [vnAddressMapping.id],
    }),
    productShippingInfos: many(productShippingInfo),
    marketShippingInfos: many(marketShippingInfo),
  }),
);

export const marketBankAccountsRelations = relations(
  marketBankAccounts,
  ({ one, many }) => ({
    market: one(markets, {
      fields: [marketBankAccounts.marketId],
      references: [markets.id],
    }),
    payouts_destinationBankAccountId: many(payouts, {
      relationName: 'payouts_destinationBankAccountId_marketBankAccounts_id',
    }),
    payouts_originBankAccountId: many(payouts, {
      relationName: 'payouts_originBankAccountId_marketBankAccounts_id',
    }),
  }),
);

export const marketBusinessInfoRelations = relations(
  marketBusinessInfo,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketBusinessInfo.id],
      references: [markets.id],
    }),
  }),
);

export const marketFollowersRelations = relations(
  marketFollowers,
  ({ one }) => ({
    customer: one(customers, {
      fields: [marketFollowers.customerId],
      references: [customers.id],
    }),
    market: one(markets, {
      fields: [marketFollowers.marketId],
      references: [markets.id],
    }),
  }),
);

export const marketInquiryInfoRelations = relations(
  marketInquiryInfo,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketInquiryInfo.id],
      references: [markets.id],
    }),
  }),
);

export const marketNamesRelations = relations(marketNames, ({ one }) => ({
  market: one(markets, {
    fields: [marketNames.marketId],
    references: [markets.id],
  }),
}));

export const marketPublicationsRelations = relations(
  marketPublications,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketPublications.marketId],
      references: [markets.id],
    }),
  }),
);

export const marketSellersRelations = relations(marketSellers, ({ one }) => ({
  profile: one(profiles, {
    fields: [marketSellers.assignedBy],
    references: [profiles.id],
  }),
  market: one(markets, {
    fields: [marketSellers.marketId],
    references: [markets.id],
  }),
  seller: one(sellers, {
    fields: [marketSellers.sellerId],
    references: [sellers.id],
  }),
}));

export const profilesRelations = relations(profiles, ({ one, many }) => ({
  marketSellers: many(marketSellers),
  orderShippingEvents: many(orderShippingEvents),
  orderShippingStatuses_arrivalProcessedBy: many(orderShippingStatus, {
    relationName: 'orderShippingStatus_arrivalProcessedBy_profiles_id',
  }),
  orderShippingStatuses_departureProcessedBy: many(orderShippingStatus, {
    relationName: 'orderShippingStatus_departureProcessedBy_profiles_id',
  }),
  users: one(users, {
    fields: [profiles.id],
    references: [users.id],
  }),
  sellers: many(sellers),
}));

export const sellersRelations = relations(sellers, ({ one, many }) => ({
  marketSellers: many(marketSellers),
  marketVerificationRequests: many(marketVerificationRequests),
  profile: one(profiles, {
    fields: [sellers.id],
    references: [profiles.id],
  }),
}));

export const marketSettlementsRelations = relations(
  marketSettlements,
  ({ one }) => ({
    settlementBank: one(settlementBanks, {
      fields: [marketSettlements.bankId],
      references: [settlementBanks.id],
    }),
    market: one(markets, {
      fields: [marketSettlements.marketId],
      references: [markets.id],
    }),
    users: one(users, {
      fields: [marketSettlements.verifiedBy],
      references: [users.id],
    }),
  }),
);

export const settlementBanksRelations = relations(
  settlementBanks,
  ({ many }) => ({
    marketSettlements: many(marketSettlements),
    marketVerificationRequests: many(marketVerificationRequests),
  }),
);

export const marketVerificationRequestsRelations = relations(
  marketVerificationRequests,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketVerificationRequests.marketId],
      references: [markets.id],
    }),
    seller: one(sellers, {
      fields: [marketVerificationRequests.requestedBy],
      references: [sellers.id],
    }),
    settlementBank: one(settlementBanks, {
      fields: [marketVerificationRequests.settlementBank],
      references: [settlementBanks.id],
    }),
    shippingCompany: one(shippingCompanies, {
      fields: [marketVerificationRequests.shippingCompanyId],
      references: [shippingCompanies.id],
    }),
  }),
);

export const shippingCompaniesRelations = relations(
  shippingCompanies,
  ({ many }) => ({
    marketVerificationRequests: many(marketVerificationRequests),
    orderShippingStatuses_arrivalShippingCompany: many(orderShippingStatus, {
      relationName:
        'orderShippingStatus_arrivalShippingCompany_shippingCompanies_id',
    }),
    orderShippingStatuses_departureShippingCompany: many(orderShippingStatus, {
      relationName:
        'orderShippingStatus_departureShippingCompany_shippingCompanies_id',
    }),
    productShippingInfos: many(productShippingInfo),
    marketShippingInfos: many(marketShippingInfo),
  }),
);

export const orderShippingEventsRelations = relations(
  orderShippingEvents,
  ({ one }) => ({
    profile: one(profiles, {
      fields: [orderShippingEvents.createdBy],
      references: [profiles.id],
    }),
    orderShippingStatus: one(orderShippingStatus, {
      fields: [orderShippingEvents.orderShippingStatusId],
      references: [orderShippingStatus.id],
    }),
  }),
);

export const orderShippingStatusRelations = relations(
  orderShippingStatus,
  ({ one, many }) => ({
    orderShippingEvents: many(orderShippingEvents),
    profile_arrivalProcessedBy: one(profiles, {
      fields: [orderShippingStatus.arrivalProcessedBy],
      references: [profiles.id],
      relationName: 'orderShippingStatus_arrivalProcessedBy_profiles_id',
    }),
    shippingCompany_arrivalShippingCompany: one(shippingCompanies, {
      fields: [orderShippingStatus.arrivalShippingCompany],
      references: [shippingCompanies.id],
      relationName:
        'orderShippingStatus_arrivalShippingCompany_shippingCompanies_id',
    }),
    profile_departureProcessedBy: one(profiles, {
      fields: [orderShippingStatus.departureProcessedBy],
      references: [profiles.id],
      relationName: 'orderShippingStatus_departureProcessedBy_profiles_id',
    }),
    shippingCompany_departureShippingCompany: one(shippingCompanies, {
      fields: [orderShippingStatus.departureShippingCompany],
      references: [shippingCompanies.id],
      relationName:
        'orderShippingStatus_departureShippingCompany_shippingCompanies_id',
    }),
    order: one(orders, {
      fields: [orderShippingStatus.orderId],
      references: [orders.id],
    }),
    orderProduct: one(orderProducts, {
      fields: [orderShippingStatus.orderItemId],
      references: [orderProducts.id],
    }),
  }),
);

export const paymentDraftsRelations = relations(
  paymentDrafts,
  ({ one, many }) => ({
    customerAddress: one(customerAddress, {
      fields: [paymentDrafts.addressId],
      references: [customerAddress.id],
    }),
    customer: one(customers, {
      fields: [paymentDrafts.customerId],
      references: [customers.id],
    }),
    payments: many(payments),
  }),
);

export const paymentEventsRelations = relations(paymentEvents, ({ one }) => ({
  payment: one(payments, {
    fields: [paymentEvents.paymentId],
    references: [payments.id],
  }),
}));

export const payoutItemsRelations = relations(payoutItems, ({ one }) => ({
  orderProduct: one(orderProducts, {
    fields: [payoutItems.orderProductId],
    references: [orderProducts.id],
  }),
  payout: one(payouts, {
    fields: [payoutItems.payoutId],
    references: [payouts.id],
  }),
}));

export const payoutsRelations = relations(payouts, ({ one, many }) => ({
  payoutItems: many(payoutItems),
  users: one(users, {
    fields: [payouts.approvedBy],
    references: [users.id],
  }),
  marketBankAccount_destinationBankAccountId: one(marketBankAccounts, {
    fields: [payouts.destinationBankAccountId],
    references: [marketBankAccounts.id],
    relationName: 'payouts_destinationBankAccountId_marketBankAccounts_id',
  }),
  market: one(markets, {
    fields: [payouts.marketId],
    references: [markets.id],
  }),
  marketBankAccount_originBankAccountId: one(marketBankAccounts, {
    fields: [payouts.originBankAccountId],
    references: [marketBankAccounts.id],
    relationName: 'payouts_originBankAccountId_marketBankAccounts_id',
  }),
}));

export const productAnalyticsRelations = relations(
  productAnalytics,
  ({ one }) => ({
    product: one(products, {
      fields: [productAnalytics.productId],
      references: [products.id],
    }),
    productVariant: one(productVariants, {
      fields: [productAnalytics.variantId],
      references: [productVariants.id],
    }),
  }),
);

export const productDescriptionsRelations = relations(
  productDescriptions,
  ({ one }) => ({
    product: one(products, {
      fields: [productDescriptions.productId],
      references: [products.id],
    }),
  }),
);

export const productMeasurementsRelations = relations(
  productMeasurements,
  ({ one }) => ({
    productOptionValue: one(productOptionValues, {
      fields: [productMeasurements.optionId],
      references: [productOptionValues.id],
    }),
    product: one(products, {
      fields: [productMeasurements.productId],
      references: [products.id],
    }),
  }),
);

export const productOptionValuesRelations = relations(
  productOptionValues,
  ({ one, many }) => ({
    productMeasurements: many(productMeasurements),
    productOption: one(productOptions, {
      fields: [productOptionValues.optionId],
      references: [productOptions.id],
    }),
    productVariantOptions: many(productVariantOptions),
  }),
);

export const productOptionsRelations = relations(
  productOptions,
  ({ one, many }) => ({
    productOptionValues: many(productOptionValues),
    product: one(products, {
      fields: [productOptions.productId],
      references: [products.id],
    }),
  }),
);

export const productPublicationsRelations = relations(
  productPublications,
  ({ one }) => ({
    product: one(products, {
      fields: [productPublications.productId],
      references: [products.id],
    }),
  }),
);

export const productShippingInfoRelations = relations(
  productShippingInfo,
  ({ one }) => ({
    shippingCompany: one(shippingCompanies, {
      fields: [productShippingInfo.companyId],
      references: [shippingCompanies.id],
    }),
    marketAddress: one(marketAddress, {
      fields: [productShippingInfo.marketAddress],
      references: [marketAddress.id],
    }),
    product: one(products, {
      fields: [productShippingInfo.productId],
      references: [products.id],
    }),
  }),
);

export const productVariantOptionsRelations = relations(
  productVariantOptions,
  ({ one }) => ({
    productOptionValue: one(productOptionValues, {
      fields: [productVariantOptions.valueId],
      references: [productOptionValues.id],
    }),
    productVariant: one(productVariants, {
      fields: [productVariantOptions.variantId],
      references: [productVariants.id],
    }),
  }),
);

export const reviewHelpfulVoteRelations = relations(
  reviewHelpfulVote,
  ({ one }) => ({
    review: one(reviews, {
      fields: [reviewHelpfulVote.reviewId],
      references: [reviews.id],
    }),
    customer: one(customers, {
      fields: [reviewHelpfulVote.votedBy],
      references: [customers.id],
    }),
  }),
);

export const reviewsRelations = relations(reviews, ({ one, many }) => ({
  reviewHelpfulVotes: many(reviewHelpfulVote),
  reviewReports: many(reviewReports),
  customer: one(customers, {
    fields: [reviews.customerId],
    references: [customers.id],
  }),
  product: one(products, {
    fields: [reviews.productId],
    references: [products.id],
  }),
}));

export const reviewReportsRelations = relations(reviewReports, ({ one }) => ({
  users: one(users, {
    fields: [reviewReports.handledBy],
    references: [users.id],
  }),
  customer: one(customers, {
    fields: [reviewReports.reportedBy],
    references: [customers.id],
  }),
  review: one(reviews, {
    fields: [reviewReports.reviewId],
    references: [reviews.id],
  }),
}));

export const wishlistRelations = relations(wishlist, ({ one }) => ({
  customer: one(customers, {
    fields: [wishlist.customerId],
    references: [customers.id],
  }),
  product: one(products, {
    fields: [wishlist.productId],
    references: [products.id],
  }),
}));

export const customerServiceCodesRelations = relations(
  customerServiceCodes,
  ({ one }) => ({
    customer: one(customers, {
      fields: [customerServiceCodes.customerId],
      references: [customers.id],
    }),
  }),
);

export const marketShippingInfoRelations = relations(
  marketShippingInfo,
  ({ one }) => ({
    shippingCompany: one(shippingCompanies, {
      fields: [marketShippingInfo.companyId],
      references: [shippingCompanies.id],
    }),
    marketAddress: one(marketAddress, {
      fields: [marketShippingInfo.marketAddress],
      references: [marketAddress.id],
    }),
    market: one(markets, {
      fields: [marketShippingInfo.marketId],
      references: [markets.id],
    }),
  }),
);

export const productsExchangeRatesRelations = relations(
  productsExchangeRates,
  ({ one }) => ({
    product: one(products, {
      fields: [productsExchangeRates.productId],
      references: [products.id],
    }),
  }),
);
