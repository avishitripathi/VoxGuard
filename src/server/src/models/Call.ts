import { Schema, model, type Types } from "mongoose";
import { CALL_STATUSES, MESSAGE_ROLES, AI_STATUSES, type CallStatus, type MessageRole, type AiStatus} from "../types";

export interface IMessage {
  role: MessageRole;
  content: string;
}

export interface IToolEvent {
  name: string;    // e.g. "payment"
  status: string;  // e.g. "failed"
  details?: string;
}

export interface ICall {
  organizationId: Types.ObjectId; // owning tenant: set by the server, never by the client
  callId: string;
  customerId: string;
  agentId: string;
  messages: IMessage[];
  toolEvents: IToolEvent[];
  status: CallStatus;
  aiStatus: AiStatus;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    role: { type: String, enum: MESSAGE_ROLES, required: true },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { _id: false }
);

const toolEventSchema = new Schema<IToolEvent>(
  {
    name: { type: String, required: true, trim: true },
    status: { type: String, required: true, trim: true },
    details: { type: String, trim: true },
  },
  { _id: false }
);

const callSchema = new Schema<ICall>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    // Unique PER ORGANIZATION (see index below): two tenants may reuse the same callId
    callId: { type: String, required: true, trim: true },
    customerId: { type: String, required: true, trim: true, index: true },
    agentId: { type: String, required: true, trim: true },
    messages: {
      type: [messageSchema],
      validate: {
        validator: (v: IMessage[]) => v.length > 0,
        message: "A call must contain at least one message",
      },
    },
    toolEvents: { type: [toolEventSchema], default: [] },
    // New calls start as "pending". They are never "safe" until actually evaluated.
    status: { type: String, enum: CALL_STATUSES, default: "pending" },
    // Did the Gemini evaluation complete? A call is only "safe" if it did.
aiStatus: { type: String, enum: AI_STATUSES, default: "pending" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Duplicate submissions inside one organization are rejected by this unique index
callSchema.index({ organizationId: 1, callId: 1 }, { unique: true });

export const Call = model<ICall>("Call", callSchema);