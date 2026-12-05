import { z } from "zod";
import { CALL_STATUSES, MESSAGE_ROLES } from "../types";

// Letters, digits, dot, underscore, hyphen only
const idString = z
  .string()
  .trim()
  .min(1, "Required")
  .max(64, "Must be at most 64 characters")
  .regex(/^[A-Za-z0-9._-]+$/, "Only letters, numbers, '.', '_' and '-' are allowed");

const messageSchema = z.object({
  role: z.enum(MESSAGE_ROLES),
  content: z.string().trim().min(1, "Message cannot be empty").max(5000),
});

const toolEventSchema = z.object({
  name: z.string().trim().min(1).max(100),
  status: z.string().trim().min(1).max(100),
  details: z.string().trim().max(1000).optional(),
});

export const createCallSchema = z.object({
  callId: idString,
  customerId: idString,
  agentId: idString,
  messages: z.array(messageSchema).min(1, "At least one message is required").max(200),
  toolEvents: z.array(toolEventSchema).max(50).default([]),
  // No "status" here on purpose: unknown fields are stripped, so clients can't set it
});

export const listCallsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(CALL_STATUSES).optional(),
});

export const callIdParamSchema = z.object({ id: idString });

export type CreateCallInput = z.infer<typeof createCallSchema>;