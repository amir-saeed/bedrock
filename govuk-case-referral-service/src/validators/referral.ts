import { z } from "zod";

export const referralTypes = [
  "Housing support",
  "Legal support",
  "Welfare support",
  "Other",
] as const;
export const priorities = ["Normal", "Urgent"] as const;

export const referralSchema = z.object({
  caseReference: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9-]{3,30}$/,
      "Enter a case reference of 3 to 30 letters, numbers or hyphens",
    ),
  referralType: z.enum(referralTypes, { error: "Select a referral type" }),
  priority: z.enum(priorities, { error: "Select a priority" }),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description")
    .max(500, "Enter a description of 500 characters or fewer"),
});
export type ReferralInput = z.infer<typeof referralSchema>;
export const draftSchema = referralSchema.extend({ submissionId: z.uuid() });
export type Draft = z.infer<typeof draftSchema>;

export function formValues(body: unknown): Record<keyof ReferralInput, string> {
  const values =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const stringField = (key: keyof ReferralInput) =>
    typeof values[key] === "string" ? values[key] : "";
  return {
    caseReference: stringField("caseReference"),
    referralType: stringField("referralType"),
    priority: stringField("priority"),
    description: stringField("description"),
  };
}
