import type { z } from "zod";

import type {
  claimStatusSchema,
  createdClaimSchema,
  claimSummarySchema,
  claimDetailsSchema,
  pickupInformationSchema,
  pickupVerificationSchema,
  collectionResultSchema,
  cancelledClaimSchema,
  claimHistoryResponseSchema,
} from "../schemas/claim-response.schemas";

export type ClaimStatus = z.infer<typeof claimStatusSchema>;

export type CreatedClaim = z.infer<typeof createdClaimSchema>;

export type ClaimSummary = z.infer<typeof claimSummarySchema>;

export type ClaimDetails = z.infer<typeof claimDetailsSchema>;

export type PickupInformation = z.infer<
  typeof pickupInformationSchema
>;

export type PickupVerification = z.infer<
  typeof pickupVerificationSchema
>;

export type CollectionResult = z.infer<
  typeof collectionResultSchema
>;

export type CancelledClaim = z.infer<
  typeof cancelledClaimSchema
>;

export type ClaimHistoryResponse = z.infer<
  typeof claimHistoryResponseSchema
>;

export interface ClaimHistoryQuery {
  status?: ClaimStatus;
  page?: number;
  limit?: number;
}
