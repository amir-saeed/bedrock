import { randomUUID } from "node:crypto";
import { draftSchema, type Draft } from "../validators/referral";
import type { ReferralRepository } from "../repositories/referrals";

export function generateReference(): string {
  return "REF-" + randomUUID().toUpperCase();
}

export function submitReferral(
  repository: ReferralRepository,
  owner: number,
  submissionId: unknown,
  sessionDraft: unknown,
): string | undefined {
  if (typeof submissionId !== "string") return undefined;
  const previous = repository.submittedReference(owner, submissionId);
  if (previous) return previous;
  const validated = draftSchema.safeParse(sessionDraft);
  if (!validated.success || validated.data.submissionId !== submissionId)
    return undefined;
  return repository.insertOnce(owner, validated.data, generateReference());
}

export function newDraft(data: Omit<Draft, "submissionId">): Draft {
  return { ...data, submissionId: randomUUID() };
}
