import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/server/db/schema";
import { configProblems, resetEnvForTests, env } from "@/server/env.server";
import {
  beginEnrolment,
  completeChallenge,
  confirmEnrolment,
  createChallenge,
  currentCounter,
  matchTotp,
  resetMfaFor,
  totpAt,
} from "@/server/auth/mfa.server";
import { applySecurityHeaders, newNonce } from "@/server/lib/security-headers";
import {
  attachLeadFile,
  MAX_LEAD_FILES,
  readLeadFile,
  uploadTokenFor,
} from "@/server/modules/lead-files.service.server";
import { submitEnquiry } from "@/server/modules/leads.service.server";
import { memoryStorageForTests, setStorageForTests } from "@/server/storage/storage.server";
import { makeActor, setupTestDb, validEnquiry } from "./db";

let t: Awaited<ReturnType<typeof setupTestDb>>;
beforeAll(async () => {
  t = await setupTestDb();
});
afterAll(async () => {
  setStorageForTests(undefined);
  await t.close();
});

const fromBase32 = (s: string) => {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...s.replace(/\s/g, "")].map((c) => A.indexOf(c).toString(2).padStart(5, "0"));
  return Buffer.from((bits.join("").match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
};

describe("two-step verification", () => {
  it("matches the RFC 6238 test vectors", () => {
    const secret = Buffer.from("12345678901234567890");
    expect(totpAt(secret, currentCounter(59_000))).toBe("287082");
    expect(totpAt(secret, currentCounter(1111111109_000))).toBe("081804");
    expect(matchTotp(secret, "287082", 59_000)).toBe(1);
    expect(matchTotp(secret, "287082", 200_000)).toBeNull();
  });

  it("enrols, refuses replays, accepts each recovery code once, and can be reset", async () => {
    const user = await makeActor(t.db, "admin");
    const { key, qrSvg } = await beginEnrolment(user);
    expect(qrSvg).toContain("<svg");
    const secret = fromBase32(key);
    const code = (step = 0) => totpAt(secret, currentCounter() + step);
    await expect(confirmEnrolment(user, "000000")).rejects.toBeTruthy();
    const { recoveryCodes } = await confirmEnrolment(user, code());
    expect(recoveryCodes.length).toBe(10);
    const [row] = await t.db.select().from(schema.users).where(eq(schema.users.id, user.id));
    expect(row!.mfaSecret).not.toContain(key.replace(/\s/g, ""));
    expect(JSON.stringify(row!.mfaRecoveryHashes)).not.toContain(recoveryCodes[0]);

    const ch = await createChallenge(user.id);
    await expect(completeChallenge(ch, code())).rejects.toBeTruthy(); // same code again
    expect((await completeChallenge(ch, code(1))).method).toBe("totp");
    expect((await completeChallenge(ch, recoveryCodes[0]!)).method).toBe("recovery");
    await expect(completeChallenge(ch, recoveryCodes[0]!)).rejects.toBeTruthy();

    await resetMfaFor(user, user.id);
    const [after] = await t.db.select().from(schema.users).where(eq(schema.users.id, user.id));
    expect(after!.mfaEnabledAt).toBeNull();
  });

  it("rejects forged, borrowed and expired challenges, and limits guesses", async () => {
    const a = await makeActor(t.db, "admin", "a@vyora.test");
    const b = await makeActor(t.db, "admin", "b@vyora.test");
    const ch = await createChallenge(a.id);
    await expect(completeChallenge(ch.replace(a.id, b.id), "123456")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    const old = await createChallenge(a.id, Date.now() - 3600_000);
    await expect(completeChallenge(old, "123456")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    const codes: string[] = [];
    for (let i = 0; i < 10; i++)
      await completeChallenge(ch, "123456").catch((e: { code: string }) => codes.push(e.code));
    expect(codes.at(-1)).toBe("RATE_LIMITED");
  });
});

describe("security headers", () => {
  const o = { production: true, https: true, frameAncestors: "", reportOnly: false };
  it("sets the full policy in production, without inline script", () => {
    const h = new Headers();
    const nonce = newNonce();
    applySecurityHeaders(h, nonce, o);
    const csp = h.get("content-security-policy")!;
    expect(csp).toContain(`script-src 'self' 'nonce-${nonce}'`);
    expect(csp.split(";").find((d) => d.includes("script-src"))).not.toMatch(/unsafe/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(h.get("x-frame-options")).toBe("DENY");
    expect(h.get("strict-transport-security")).toMatch(/max-age=31536000/);
    expect(h.get("x-content-type-options")).toBe("nosniff");
    expect(h.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  });
  it("keeps a stricter policy set by a route, and a new nonce each time", () => {
    const h = new Headers({ "content-security-policy": "default-src 'none'" });
    applySecurityHeaders(h, newNonce(), o);
    expect(h.get("content-security-policy")).toBe("default-src 'none'");
    expect(newNonce()).not.toBe(newNonce());
  });
});

describe("production configuration", () => {
  const problems = (over: Record<string, unknown>) =>
    configProblems({
      ...env(),
      NODE_ENV: "production",
      SITE_URL: "https://vyora.in",
      APP_SECRET: "k9".repeat(20),
      ...over,
    }).join(" ");
  it("refuses missing, local and insecure site addresses and placeholder secrets", () => {
    resetEnvForTests();
    expect(problems({})).toBe("");
    expect(problems({ SITE_URL: "" })).toMatch(/SITE_URL is required/);
    expect(problems({ SITE_URL: "https://localhost:8080" })).toMatch(/local address/);
    expect(problems({ SITE_URL: "http://vyora.in" })).toMatch(/https/);
    expect(problems({ APP_SECRET: "replace-with-a-long-random-secret-at-least" })).toMatch(
      /APP_SECRET/,
    );
    expect(problems({ EMAIL_PROVIDER: "log" })).toMatch(/development only/);
    expect(problems({ EMAIL_PROVIDER: "resend" })).toMatch(/RESEND_API_KEY/);
  });
});

describe("files sent with an enquiry", () => {
  const PDF = new TextEncoder().encode(`%PDF-1.7\n${"%test".repeat(40)}`);
  it("accepts real PDFs and images only, up to the limit, and keeps them private", async () => {
    setStorageForTests(memoryStorageForTests());
    const r = await submitEnquiry(validEnquiry(), { ipHash: "ip-files" });
    if (!r.ok) throw new Error("enquiry failed");
    const token = r.uploadToken!;
    const html = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    await expect(attachLeadFile(token, { name: "plan.pdf", bytes: html })).rejects.toBeTruthy();
    expect(await attachLeadFile(token, { name: "../../plan v2.exe", bytes: PDF })).toEqual({
      filename: "plan v2.pdf",
    });
    for (let i = 1; i < MAX_LEAD_FILES; i++)
      await attachLeadFile(token, { name: `p${i}.pdf`, bytes: PDF });
    await expect(attachLeadFile(token, { name: "x.pdf", bytes: PDF })).rejects.toBeTruthy();
    const [f] = await t.db.select().from(schema.leadFiles);
    const editor = await makeActor(t.db, "content_manager");
    const sales = await makeActor(t.db, "sales_executive");
    await expect(readLeadFile(editor, f!.id)).rejects.toBeTruthy();
    await expect(readLeadFile(sales, f!.id)).rejects.toBeTruthy(); // not assigned to them
    const forged = token.slice(0, -4) + "0000";
    await expect(attachLeadFile(forged, { name: "x.pdf", bytes: PDF })).rejects.toBeTruthy();
    const late = await uploadTokenFor(f!.leadId, Date.now() - 3600_000);
    await expect(attachLeadFile(late, { name: "x.pdf", bytes: PDF })).rejects.toBeTruthy();
  });
});
