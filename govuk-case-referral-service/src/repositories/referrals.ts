import type { DatabaseSync } from "node:sqlite";
import type { Draft, ReferralInput } from "../validators/referral";

export interface Viewer {
  id: number;
  role: "caseworker" | "reviewer";
}
export interface Referral extends ReferralInput {
  reference: string;
  status: string;
  createdAt: string;
  submittedDate: string;
}
const projection = `reference, case_reference AS caseReference, referral_type AS referralType, priority,
 description, status, strftime('%Y-%m-%dT%H:%M:%SZ',created_at) AS createdAt`;
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "Europe/London",
});
function mapReferral(row: Record<string, unknown>): Referral {
  const record = row as unknown as Omit<Referral, "submittedDate">;
  return {
    ...record,
    submittedDate: dateFormat.format(new Date(record.createdAt)),
  };
}

export class ReferralRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(viewer: Viewer): Referral[] {
    const order = " ORDER BY created_at DESC, id DESC";
    const base = "SELECT " + projection + " FROM referrals";
    const rows =
      viewer.role === "reviewer"
        ? this.db.prepare(base + order).all()
        : this.db
            .prepare(base + " WHERE owner_user_id = ?" + order)
            .all(viewer.id);
    return rows.map(mapReferral);
  }

  find(viewer: Viewer, reference: string): Referral | undefined {
    const sql = "SELECT " + projection + " FROM referrals WHERE reference = ?";
    const row =
      viewer.role === "reviewer"
        ? this.db.prepare(sql).get(reference)
        : this.db
            .prepare(sql + " AND owner_user_id = ?")
            .get(reference, viewer.id);
    return row && mapReferral(row);
  }

  submittedReference(owner: number, submissionId: string): string | undefined {
    const row = this.db
      .prepare(
        "SELECT reference FROM referrals WHERE owner_user_id = ? AND submission_id = ?",
      )
      .get(owner, submissionId);
    return row && String(row.reference);
  }

  insertOnce(owner: number, draft: Draft, reference: string): string {
    this.db
      .prepare(
        `INSERT INTO referrals
      (reference, case_reference, referral_type, priority, description, owner_user_id, submission_id)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(submission_id) DO NOTHING`,
      )
      .run(
        reference,
        draft.caseReference,
        draft.referralType,
        draft.priority,
        draft.description,
        owner,
        draft.submissionId,
      );
    const stored = this.submittedReference(owner, draft.submissionId);
    if (!stored) throw new Error("Submission could not be recorded");
    return stored;
  }
}
