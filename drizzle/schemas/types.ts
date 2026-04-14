import { refundRequestStatus, refundRequestType } from './schema';

export type RefundRequestStatus =
  (typeof refundRequestStatus.enumValues)[number];
export type RefundRequestType = (typeof refundRequestType.enumValues)[number];
