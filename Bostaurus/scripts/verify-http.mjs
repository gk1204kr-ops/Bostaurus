import "dotenv/config";
import assert from "node:assert/strict";
const origin = process.env.VERIFY_ORIGIN ?? "http://localhost:3100";
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
  throw new Error("Verification is restricted to localhost");
let cookie = "";
async function request(path, method = "GET", body) {
  return fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      Origin: origin,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function check(label, work) {
  try {
    await work();
    console.info(label + ": PASS");
  } catch {
    console.error(label + ": FAIL (details suppressed)");
    process.exitCode = 1;
  }
}
await check("HTTP liveness", async () =>
  assert.equal((await request("/api/v1/health/live")).status, 200),
);
await check("Unauthenticated admin redirect", async () => {
  const r = await request("/admin");
  assert.equal(r.status, 307);
  assert.equal(new URL(r.headers.get("location"), origin).pathname, "/login");
});
await check("Login screen", async () => {
  const r = await request("/login");
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Staff sign in/);
});
await check("Unauthenticated current user", async () =>
  assert.equal((await request("/api/v1/auth/me")).status, 401),
);
if (process.argv.includes("--public-only")) process.exit(process.exitCode ?? 0);
await check("HTTP database readiness", async () =>
  assert.equal((await request("/api/v1/health/ready")).status, 200),
);
try {
  await check("Bootstrap login", async () => {
    const r = await request("/api/v1/auth/staff/login", "POST", {
      email: process.env.SEED_SUPER_ADMIN_EMAIL,
      password: process.env.SEED_SUPER_ADMIN_PASSWORD,
    });
    assert.equal(r.status, 200);
    const header = r.headers.get("set-cookie");
    assert.ok(header);
    cookie = header.split(";")[0];
    assert.match(header, /HttpOnly/i);
    assert.match(header, /SameSite=Lax/i);
  });
  if (cookie) {
    await check("HTTP current user safe DTO", async () => {
      const r = await request("/api/v1/auth/me");
      assert.equal(r.status, 200);
      const body = await r.json();
      assert.ok(body.data.roles.includes("SUPER_ADMIN"));
      assert.doesNotMatch(
        JSON.stringify(body),
        /passwordHash|tokenHash|lockedUntil|failedAttempts/,
      );
    });
    for (const path of [
      "/admin",
      "/admin/staff",
      "/admin/zones",
      "/admin/audit",
      "/api/v1/staff",
      "/api/v1/zones",
      "/api/v1/roles",
      "/api/v1/permissions",
      "/api/v1/audit",
    ])
      await check(path, async () => assert.equal((await request(path)).status, 200));
    await check("Authenticated login redirect", async () => {
      const r = await request("/login");
      assert.equal(r.status, 307);
      assert.equal(new URL(r.headers.get("location"), origin).pathname, "/admin");
    });
  }
} finally {
  if (cookie) {
    await check("HTTP logout", async () =>
      assert.equal((await request("/api/v1/auth/staff/logout", "POST")).status, 200),
    );
    await check("Logged-out session rejected", async () =>
      assert.equal((await request("/api/v1/auth/me")).status, 401),
    );
  }
}
