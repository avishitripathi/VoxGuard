import type { Types } from "mongoose";
import { Invitation, User } from "../models";
import { AppError } from "../middleware/errorHandler";
import { env } from "../config/env";
import { newInvitationToken } from "./authService";
import type { InvitableRole } from "../types";

// Creates an invitation and returns the invite link. The raw token appears ONLY in this
// return value (shown once to the admin); the database stores just its hash.
export async function createInvitation(input: {
  organizationId: Types.ObjectId;
  email: string;
  role: InvitableRole;
  invitedBy: string;
}) {
  if (await User.exists({ email: input.email })) {
    throw new AppError(409, "A user with this email already exists");
  }

  // A new invitation replaces any still-pending one for the same person and organization
  await Invitation.deleteMany({ organizationId: input.organizationId, email: input.email, acceptedAt: null });

  const { token, tokenHash } = newInvitationToken();
  const expiresAt = new Date(Date.now() + env.invitationTtlHours * 3_600_000);
  const invitation = await Invitation.create({
    email: input.email,
    organizationId: input.organizationId,
    role: input.role,
    tokenHash,
    expiresAt,
    invitedBy: input.invitedBy,
  });

  return {
    id: String(invitation._id),
    email: invitation.email,
    role: invitation.role,
    expiresAt,
    // Link to the frontend signup page
    inviteUrl: `${env.clientOrigins[0]}/signup?token=${token}`,
  };
}
