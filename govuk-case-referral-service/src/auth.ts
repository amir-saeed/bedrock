import express, { type ErrorRequestHandler, type Express } from "express";
import session from "express-session";
import { rateLimit } from "express-rate-limit";
import { csrfSync } from "csrf-sync";
import type { DatabaseSync } from "node:sqlite";
import type { Draft } from "./validators/referral";
import {
  type DemoRole,
  requireDemoEnvironment,
  verifyPassword,
} from "./database/seed";

interface User {
  id: number;
  role: DemoRole;
  username: string;
}

declare module "express-session" {
  interface SessionData {
    user?: User;
    draft?: Draft;
  }
}

export function installAuth(
  app: Express,
  db: DatabaseSync,
  options: { sessionSecret: string; secureCookies?: boolean },
) {
  requireDemoEnvironment();
  if (
    !options.sessionSecret ||
    Buffer.byteLength(options.sessionSecret) < 32 ||
    /^<.*>$/.test(options.sessionSecret)
  ) {
    throw new Error("Configure a random session secret of at least 32 bytes.");
  }
  const cookieName = "referral.sid";
  const secure = options.secureCookies ?? "auto";
  app.use(
    express.urlencoded({ extended: false, limit: "8kb", parameterLimit: 20 }),
  );
  app.use(
    session({
      name: cookieName,
      secret: options.sessionSecret,
      resave: false,
      rolling: true,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure,
        maxAge: 30 * 60 * 1000,
      },
    }),
  );
  const { csrfSynchronisedProtection, generateToken, invalidCsrfTokenError } =
    csrfSync({
      getTokenFromRequest: (req) =>
        typeof req.body?._csrf === "string" ? req.body._csrf : undefined,
    });
  app.use(csrfSynchronisedProtection);
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.locals.user = req.session.user;
    if (req.session.user) res.locals.csrfToken = generateToken(req);
    next();
  });

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).render("pages/error.njk", {
        title: "Too many sign-in attempts",
        message: "Try signing in again in 15 minutes.",
      }),
  });
  app.get("/login", (req, res) => {
    if (req.session.user) {
      res.redirect(303, "/referrals");
      return;
    }
    res.render("pages/login.njk", { csrfToken: generateToken(req) });
  });
  app.post("/login", limiter, async (req, res, next) => {
    const username =
      typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const row =
      username.length <= 128
        ? db
            .prepare(
              "SELECT id, username, password_hash, role FROM users WHERE username = ?",
            )
            .get(username)
        : undefined;
    const matches = await verifyPassword(
      password.length <= 512 ? password : "",
      typeof row?.password_hash === "string" ? row.password_hash : undefined,
    );
    if (
      !matches ||
      !row ||
      (row.role !== "caseworker" && row.role !== "reviewer")
    ) {
      res.status(401).render("pages/login.njk", {
        username,
        error: "Enter a valid username and password",
      });
      return;
    }
    const user: User = {
      id: Number(row.id),
      username: String(row.username),
      role: row.role,
    };
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.user = user;
      req.session.save((saveError) => {
        if (saveError) return next(saveError);
        res.redirect(303, "/referrals");
      });
    });
  });
  app.post("/logout", (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie(cookieName, {
        httpOnly: true,
        sameSite: "lax",
        secure: options.secureCookies ?? req.secure,
        path: "/",
      });
      res.redirect(303, "/");
    });
  });
  const handleSecurityError: ErrorRequestHandler = (error, _req, res, next) => {
    if (error === invalidCsrfTokenError) {
      res
        .status(403)
        .set("Cache-Control", "no-store")
        .render("pages/error.njk", {
          title: "Your form has expired",
          message:
            "Return to the previous page and reload it before trying again.",
        });
    } else if (
      error?.type === "entity.too.large" ||
      error?.type === "parameters.too.many"
    ) {
      res.status(413).render("pages/error.njk", {
        title: "Your form is too large",
        message: "Use a shorter entry and try again.",
      });
    } else {
      next(error);
    }
  };
  app.use(handleSecurityError);
}
