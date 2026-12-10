import { randomBytes } from "node:crypto";
import path from "node:path";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import nunjucks from "nunjucks";

import type { DatabaseSync } from "node:sqlite";
import { installAuth } from "./auth";
import { referralRouter } from "./routes/referrals";

interface AppOptions {
  db: DatabaseSync;
  sessionSecret: string;
  secureCookies?: boolean;
}

export function createApp(options: AppOptions) {
  const app = express();
  const frontend = path.dirname(require.resolve("govuk-frontend/package.json"));
  const dist = path.join(frontend, "dist");
  const assets = path.join(dist, "govuk");
  app.disable("x-powered-by");
  nunjucks.configure([path.join(__dirname, "views"), dist], {
    express: app,
    autoescape: true,
  });

  app.use((_req, res, next) => {
    res.locals.cspNonce = randomBytes(18).toString("base64");
    res.on("finish", () =>
      console.info(
        JSON.stringify({
          event: "request",
          status: res.statusCode,
        }),
      ),
    );
    next();
  });
  app.use(
    helmet({
      strictTransportSecurity: false,
      contentSecurityPolicy: {
        directives: {
          scriptSrc: [
            "'self'",
            (_req, res) =>
              "'nonce-" + (res as express.Response).locals.cspNonce + "'",
          ],
          styleSrc: ["'self'"],
          fontSrc: ["'self'"],
          upgradeInsecureRequests: null,
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );
  for (const file of ["govuk-frontend.min.css", "govuk-frontend.min.js"]) {
    app.get("/frontend/" + file, (_req, res) =>
      res.sendFile(path.join(assets, file)),
    );
  }
  app.use("/assets", express.static(path.join(assets, "assets")));
  app.use("/public", express.static(path.join(__dirname, "public")));
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  installAuth(app, options.db, options);
  app.use("/referrals", referralRouter(options.db));
  app.get("/", (_req, res) => res.render("pages/start.njk"));
  app.use((_req, res) =>
    res.status(404).render("pages/error.njk", {
      title: "Page not found",
      message: "Check the address or return to the start page.",
    }),
  );
  const handleError: ErrorRequestHandler = (_error, _req, res, next) => {
    if (res.headersSent) return next(_error);
    console.error(JSON.stringify({ event: "request_failed" }));
    res.status(500).render(
      "pages/error.njk",
      {
        title: "There is a problem with the service",
        message: "Try again later.",
      },
      (renderError, html) => {
        if (renderError)
          res
            .type("text")
            .send("Fictional demonstration service temporarily unavailable.");
        else res.send(html);
      },
    );
  };
  app.use(handleError);
  return app;
}
