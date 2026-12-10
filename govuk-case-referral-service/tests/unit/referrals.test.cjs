const { openDatabase } = require("../../dist/database");
const { ReferralRepository } = require("../../dist/repositories/referrals");
const {
  generateReference,
  newDraft,
  submitReferral,
} = require("../../dist/services/referrals");
const {
  referralSchema,
  formValues,
} = require("../../dist/validators/referral");

const input = {
  caseReference: "CASE-42",
  referralType: "Housing support",
  priority: "Normal",
  description: "A fictional example.",
};
test.each([
  ["caseReference", "ab"],
  ["caseReference", "x".repeat(31)],
  ["caseReference", "ABC/4"],
  ["referralType", "unknown"],
  ["priority", "soon"],
  ["description", "   "],
  ["description", "x".repeat(501)],
])("rejects invalid %s", (field, value) => {
  expect(referralSchema.safeParse({ ...input, [field]: value }).success).toBe(
    false,
  );
});
test("accepts the documented boundaries and discards unexpected fields", () => {
  for (const length of [3, 30]) {
    expect(
      referralSchema.parse(
        formValues({
          ...input,
          caseReference: "A".repeat(length),
          description: "x".repeat(500),
          owner: 55,
        }),
      ),
    ).toEqual({
      ...input,
      caseReference: "A".repeat(length),
      description: "x".repeat(500),
    });
  }
  expect(
    formValues({ ...input, caseReference: ["A", "B"] }).caseReference,
  ).toBe("");
});
test("server issues distinct public references", () => {
  expect(generateReference()).toMatch(/^REF-[0-9A-F-]{36}$/);
  expect(generateReference()).not.toBe(generateReference());
});

describe("submission and reads", () => {
  let database, repository;
  const owner = { id: 1, role: "caseworker" },
    other = { id: 2, role: "caseworker" },
    reviewer = { id: 3, role: "reviewer" };
  beforeEach(() => {
    database = openDatabase(":memory:");
    const insertUser = database.prepare(
      "INSERT INTO users(id,username,password_hash,role) VALUES(?,?,?,?)",
    );
    for (const user of [owner, other, reviewer])
      insertUser.run(user.id, "fixture-" + user.id, "unused", user.role);
    repository = new ReferralRepository(database);
  });
  afterEach(() => database.close());
  test("rejects an absent, superseded or invalid draft", () => {
    const draft = newDraft(input);
    for (const invalid of [
      undefined,
      newDraft(input),
      { ...draft, priority: "invalid" },
    ])
      expect(
        submitReferral(repository, owner.id, draft.submissionId, invalid),
      ).toBeUndefined();
    expect(repository.list(owner)).toEqual([]);
  });
  test("database reconciles duplicate submissions and scopes retrieval to the owner", () => {
    const draft = newDraft(input);
    const reference = submitReferral(
      repository,
      owner.id,
      draft.submissionId,
      draft,
    );
    expect(repository.insertOnce(owner.id, draft, generateReference())).toBe(
      reference,
    );
    expect(
      submitReferral(repository, owner.id, draft.submissionId, undefined),
    ).toBe(reference);
    expect(
      submitReferral(repository, other.id, draft.submissionId, undefined),
    ).toBeUndefined();
    expect(repository.list(owner)).toHaveLength(1);
    expect(repository.list(other)).toEqual([]);
    expect(repository.find(other, reference)).toBeUndefined();
    expect(repository.find(owner, reference)).toEqual(
      repository.find(reviewer, reference),
    );
    expect(repository.list(reviewer)[0]).toMatchObject({
      ...input,
      reference,
      status: "Submitted",
    });
  });
});
