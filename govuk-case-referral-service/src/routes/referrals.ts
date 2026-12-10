import { Router, type RequestHandler } from "express";
import type { DatabaseSync } from "node:sqlite";
import { ReferralRepository } from "../repositories/referrals";
import { newDraft, submitReferral } from "../services/referrals";
import {
  draftSchema,
  formValues,
  priorities,
  referralSchema,
  referralTypes,
} from "../validators/referral";

const caseworkerOnly: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role === "caseworker") return next();
  res.status(403).render("pages/error.njk", {
    title: "You cannot create referrals",
    message: "Sign in as a caseworker to create a referral.",
  });
};

export function referralRouter(db: DatabaseSync): Router {
  const router = Router();
  const repository = new ReferralRepository(db);
  router.use((_req, res, next) => {
    if (!res.locals.user) {
      res.redirect(303, "/login");
      return;
    }
    next();
  });
  router.get("/", (_req, res) =>
    res.render("pages/dashboard.njk", {
      referrals: repository.list(res.locals.user),
    }),
  );
  router.get("/new", caseworkerOnly, (req, res) => {
    res.render("pages/referral-form.njk", {
      values: req.session.draft ?? {},
      errors: {},
      referralTypes,
      priorities,
    });
  });
  router.post("/new", caseworkerOnly, (req, res) => {
    const values = formValues(req.body);
    const parsed = referralSchema.safeParse(values);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues)
        errors[String(issue.path[0])] ??= issue.message;
      res.status(400).render("pages/referral-form.njk", {
        values,
        errors,
        priorities,
        referralTypes,
      });
      return;
    }
    req.session.draft = newDraft(parsed.data);
    res.redirect(303, "/referrals/check-answers");
  });
  router.get("/check-answers", caseworkerOnly, (req, res) => {
    const draft = draftSchema.safeParse(req.session.draft);
    if (!draft.success) {
      res.redirect(303, "/referrals/new");
      return;
    }
    res.render("pages/check-answers.njk", { draft: draft.data });
  });
  router.post("/submit", caseworkerOnly, (req, res) => {
    const submissionId: unknown = req.body?.submissionId;
    const reference = submitReferral(
      repository,
      res.locals.user.id,
      submissionId,
      req.session.draft,
    );
    if (!reference) {
      res.redirect(303, "/referrals/new");
      return;
    }
    if (req.session.draft?.submissionId === submissionId)
      delete req.session.draft;
    res.redirect(303, "/referrals/confirmation/" + reference);
  });
  const show =
    (template: string): RequestHandler =>
    (req, res) => {
      const referral = repository.find(
        res.locals.user,
        String(req.params.reference),
      );
      if (!referral) {
        res.status(404).render("pages/error.njk", {
          title: "Page not found",
          message: "Check the address or return to the start page.",
        });
        return;
      }
      res.render(template, { referral });
    };
  router.get("/confirmation/:reference", show("pages/confirmation.njk"));
  router.get("/:reference", show("pages/detail.njk"));
  return router;
}
