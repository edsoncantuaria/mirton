import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { readFileSync, existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import {
  body,
  requireText,
  type App,
  type AppDeps,
  type Ctx,
  type SessionUser,
} from "./context.js";
import { markChargePaid, recordWebhook } from "./payments.js";
import { accountRoutes } from "./routes-accounts.js";
import { catalogRoutes } from "./routes-catalog.js";
import { contractRoutes } from "./routes-contracts.js";
import { exportRoutes } from "./routes-export.js";
import { funnelRoutes } from "./routes-funnel.js";
import { lifecycleRoutes } from "./routes-lifecycle.js";
import { opsRoutes } from "./routes-ops.js";
import { payoutRoutes } from "./routes-payouts.js";
import {
  HttpError,
  RateLimiter,
  hashPassword,
  id,
  nowIso,
  sha256,
  slugify,
  token,
  verifyMpSignature,
  verifyPassword,
  verifyStripeSignature,
} from "./util.js";

const COOKIE = "mirton_session";
const authLimiter = new RateLimiter(20, 15 * 60 * 1000);

function startSession(
  deps: AppDeps,
  c: Ctx,
  userId: string,
  companyId: string,
): void {
  const raw = token("ses");
  const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  deps.db.run(
    "INSERT INTO sessions (id, user_id, company_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)",
    id("ses"),
    userId,
    companyId,
    sha256(raw),
    expires.toISOString(),
  );
  setCookie(c, COOKIE, raw, {
    httpOnly: true,
    sameSite: "Lax",
    secure: deps.paymentEnv.appUrl.startsWith("https://"),
    path: "/",
    expires,
  });
}
function mePayload(deps: AppDeps, c: Ctx) {
  const s = c.get("session") as SessionUser;
  const company = deps.db.get(
    `SELECT id, name, slug, logo, document, phone, address, plan,
     admin_fee_bp AS adminFeeBp, fine_bp AS fineBp, interest_bp AS interestBp
     FROM companies WHERE id = ?`,
    s.companyId,
  );
  return {
    user: { id: s.userId, name: s.name, email: s.email },
    company,
  };
}

export function createApp(deps: AppDeps): App {
  const app: App = new Hono();
  app.use("*", async (c, next) => {
    c.set("deps", deps);
    await next();
  });
  app.onError((err, c) => {
    if (err instanceof HttpError)
      return c.json({ error: err.message }, err.status as 400);
    return c.json({ error: "Algo falhou aqui dentro. Tente de novo." }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true, app: "mirton" }));

  app.post("/api/auth/register", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const name = requireText(input.name, "o nome");
    const email = requireText(input.email, "o e-mail", 200).toLowerCase();
    const password = requireText(input.password, "a senha", 200);
    const companyName = requireText(input.companyName, "o nome da imobiliária");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      throw new HttpError(400, "E-mail não parece válido.");
    if (password.length < 8)
      throw new HttpError(400, "Senha tem pelo menos 8 caracteres.");
    if (!authLimiter.check(`register:${email}`))
      throw new HttpError(429, "Tentativas demais; espere um pouco.");
    const db = deps.db;
    if (db.get("SELECT id FROM users WHERE email = ?", email))
      throw new HttpError(409, "Já existe conta com esse e-mail.");
    const userId = id("usr");
    const companyId = id("cmp");
    let slug = slugify(companyName);
    if (db.get("SELECT id FROM companies WHERE slug = ?", slug))
      slug = `${slug}-${companyId.slice(4, 10).toLowerCase()}`;
    db.tx(() => {
      db.run(
        "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
        userId,
        name,
        email,
        hashPassword(password),
        nowIso(),
      );
      db.run(
        `INSERT INTO companies (id, owner_id, name, slug, plan, created_at)
         VALUES (?, ?, ?, ?, 'essencial', ?)`,
        companyId,
        userId,
        companyName,
        slug,
        nowIso(),
      );
    });
    startSession(deps, c, userId, companyId);
    c.set("session", {
      userId,
      companyId,
      name,
      email,
      companyName,
      plan: "essencial",
    });
    return c.json(mePayload(deps, c), 201);
  });

  app.post("/api/auth/login", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const email = requireText(input.email, "o e-mail", 200).toLowerCase();
    const password = requireText(input.password, "a senha", 200);
    if (!authLimiter.check(`login:${email}`))
      throw new HttpError(429, "Tentativas demais; espere um pouco.");
    const row = deps.db.get<{
      userId: string;
      name: string;
      passwordHash: string;
      companyId: string;
      companyName: string;
      plan: string;
    }>(
      `SELECT u.id AS userId, u.name, u.password_hash AS passwordHash,
       co.id AS companyId, co.name AS companyName, co.plan
       FROM users u JOIN companies co ON co.owner_id = u.id WHERE u.email = ?`,
      email,
    );
    if (!row || !verifyPassword(password, row.passwordHash))
      throw new HttpError(401, "E-mail ou senha não conferem.");
    startSession(deps, c, row.userId, row.companyId);
    c.set("session", { ...row, email });
    return c.json(mePayload(deps, c));
  });

  app.post("/api/auth/logout", (c: Ctx) => {
    const raw = getCookie(c, COOKIE);
    if (raw)
      deps.db.run("DELETE FROM sessions WHERE token_hash = ?", sha256(raw));
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  app.post("/api/auth/forgot", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const email = requireText(input.email, "o e-mail", 200).toLowerCase();
    if (!authLimiter.check(`forgot:${email}`))
      throw new HttpError(429, "Tentativas demais; espere um pouco.");
    const user = deps.db.get<{ id: string; name: string }>(
      "SELECT id, name FROM users WHERE email = ?",
      email,
    );
    if (user) {
      if (!deps.mailer.configured)
        throw new HttpError(
          503,
          "E-mail (SMTP) não está configurado. Configure SMTP_HOST e SMTP_FROM para enviar o link de troca de senha.",
        );
      const raw = token("rst");
      deps.db.run(
        `INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at)
         VALUES (?, ?, 'reset', ?, ?)`,
        id("tok"),
        user.id,
        sha256(raw),
        new Date(Date.now() + 3600 * 1000).toISOString(),
      );
      await deps.mailer.send(
        email,
        "Mirton — trocar senha",
        `Oi, ${user.name}. Foi pedida a troca da senha do Mirton. ` +
          `Abra este link em até 1 hora: ${deps.paymentEnv.appUrl}/?reset=${raw}\n` +
          "Se não foi você, ignore este e-mail.",
      );
    }
    return c.json({
      ok: true,
      message:
        "Se houver conta com esse e-mail, o link de troca de senha será enviado.",
    });
  });

  app.post("/api/auth/reset", async (c: Ctx) => {
    const input = await body<Record<string, unknown>>(c);
    const raw = requireText(input.token, "o link de troca", 200);
    const password = requireText(input.password, "a nova senha", 200);
    if (password.length < 8)
      throw new HttpError(400, "Senha tem pelo menos 8 caracteres.");
    const row = deps.db.get<{ id: string; userId: string; expiresAt: string }>(
      `SELECT id, user_id AS userId, expires_at AS expiresAt FROM auth_tokens
       WHERE token_hash = ? AND kind = 'reset' AND used_at IS NULL`,
      sha256(raw),
    );
    if (!row || row.expiresAt < nowIso())
      throw new HttpError(400, "Link de troca vencido; peça outro.");
    deps.db.tx(() => {
      deps.db.run(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        hashPassword(password),
        row.userId,
      );
      deps.db.run(
        "UPDATE auth_tokens SET used_at = ? WHERE id = ?",
        nowIso(),
        row.id,
      );
      deps.db.run("DELETE FROM sessions WHERE user_id = ?", row.userId);
    });
    return c.json({ ok: true });
  });

  app.post("/api/webhooks/stripe", async (c: Ctx) => {
    const secret =
      deps.stripeWebhookSecret ?? process.env.STRIPE_WEBHOOK_SECRET ?? "";
    if (!secret) throw new HttpError(503, "Webhook da Stripe não configurado.");
    const payload = await c.req.text();
    if (
      !verifyStripeSignature(
        payload,
        c.req.header("stripe-signature") ?? "",
        secret,
      )
    )
      throw new HttpError(400, "Assinatura da Stripe inválida.");
    const event = JSON.parse(payload) as {
      id?: string;
      type?: string;
      data?: { object?: { metadata?: { charge_id?: string } } };
    };
    if (event.id && recordWebhook(deps.db, "stripe", event.id)) {
      const chargeId = event.data?.object?.metadata?.charge_id;
      if (event.type === "checkout.session.completed" && chargeId)
        markChargePaid(deps.db, chargeId);
    }
    return c.json({ received: true });
  });

  app.post("/api/webhooks/mercadopago", async (c: Ctx) => {
    const secret =
      deps.mpWebhookSecret ?? process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "";
    if (!secret)
      throw new HttpError(503, "Webhook do Mercado Pago não configurado.");
    const payload = (await c.req.json().catch(() => ({}))) as {
      id?: string | number;
      type?: string;
      data?: { id?: string | number };
    };
    const dataId = String(payload.data?.id ?? c.req.query("data.id") ?? "");
    const ok = verifyMpSignature(
      c.req.header("x-signature") ?? "",
      secret,
      dataId,
      c.req.header("x-request-id") ?? "",
    );
    if (!ok) throw new HttpError(400, "Assinatura do Mercado Pago inválida.");
    const eventId = String(payload.id ?? dataId);
    if (recordWebhook(deps.db, "mercadopago", eventId) && dataId) {
      const res = await deps.fetchFn(
        `https://api.mercadopago.com/v1/payments/${dataId}`,
        {
          headers: {
            Authorization: `Bearer ${deps.paymentEnv.mercadoPagoToken}`,
          },
        },
      );
      if (res.ok) {
        const payment = (await res.json()) as {
          status?: string;
          external_reference?: string;
        };
        if (payment.status === "approved" && payment.external_reference)
          markChargePaid(deps.db, payment.external_reference);
      }
    }
    return c.json({ received: true });
  });

  app.use("/api/*", async (c: Ctx, next) => {
    const raw = getCookie(c, COOKIE);
    const row = raw
      ? deps.db.get<SessionUser & { expiresAt: string }>(
          `SELECT u.id AS userId, co.id AS companyId, u.name, u.email,
           co.name AS companyName, co.plan, s.expires_at AS expiresAt
           FROM sessions s JOIN users u ON u.id = s.user_id
           JOIN companies co ON co.id = s.company_id WHERE s.token_hash = ?`,
          sha256(raw),
        )
      : undefined;
    if (!row || row.expiresAt < nowIso())
      throw new HttpError(401, "Entre na conta para continuar.");
    c.set("session", row);
    await next();
  });

  app.get("/api/me", (c: Ctx) => c.json(mePayload(deps, c)));
  catalogRoutes(app);
  contractRoutes(app);
  opsRoutes(app);
  funnelRoutes(app);
  payoutRoutes(app);
  accountRoutes(app);
  lifecycleRoutes(app);
  exportRoutes(app);

  if (deps.staticDir) {
    const types: Record<string, string> = {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript",
      ".css": "text/css",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".woff2": "font/woff2",
    };
    app.get("*", (c) => {
      const path = normalize(c.req.path).replace(/^(\.\.[/\\])+/, "");
      const file = join(deps.staticDir as string, path);
      if (existsSync(file) && extname(file)) {
        return c.body(readFileSync(file), 200, {
          "Content-Type": types[extname(file)] ?? "application/octet-stream",
        });
      }
      const index = join(deps.staticDir as string, "index.html");
      if (existsSync(index)) return c.html(readFileSync(index, "utf8"));
      return c.text("Mirton", 404);
    });
  }
  return app;
}
