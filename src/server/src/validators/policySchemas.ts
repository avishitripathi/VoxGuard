import { z } from "zod";

export const updatePolicyBodySchema = z.object({ enabled: z.boolean() }).strict();