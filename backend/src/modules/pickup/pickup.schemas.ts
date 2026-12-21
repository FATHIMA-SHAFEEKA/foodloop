import { z } from "zod";

export const verifyPickupSchema = z.object({
  claimId: z.uuid(),
  code: z.string().regex(/^[0-9]{6}$/),
}).strict();

export type VerifyPickupInput =
  z.infer<typeof verifyPickupSchema>;

export const confirmCollectionSchema =
  z.object({}).strict();
