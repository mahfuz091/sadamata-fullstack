#!/usr/bin/env node
// Phase 1 smoke test for the mobile API.
//
//   API_BASE_URL=http://localhost:3000 node mobile/scripts/smoke-api.mjs
//   API_BASE_URL=... SMOKE_REGISTER=1 node mobile/scripts/smoke-api.mjs
//   API_BASE_URL=... SMOKE_EMAIL=you@example.com SMOKE_PASSWORD=secret node mobile/scripts/smoke-api.mjs
//
// SMOKE_REGISTER creates a disposable account (mobile-smoke-<timestamp>@example.com).

const BASE = (process.env.API_BASE_URL || "http://localhost:3000")
  .trim()
  .replace(/\/+$/, "");
const REGISTER = process.env.SMOKE_REGISTER === "1";
const EMAIL = process.env.SMOKE_EMAIL || `mobile-smoke-${Date.now()}@example.com`;
const PASSWORD = process.env.SMOKE_PASSWORD || "SmokeTest123";

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function api(path, { method = "GET", body, token, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  console.log(`Mobile API smoke test → ${BASE}\n`);

  console.log("public catalog");
  const categories = await api("/api/mobile/categories");
  check(
    "GET /categories",
    categories.status === 200 && categories.json?.data?.categories?.length > 0,
    `status ${categories.status}`
  );

  const products = await api("/api/mobile/products?pageSize=3&sort=price_asc");
  const item = products.json?.data?.items?.[0];
  check(
    "GET /products",
    products.status === 200 && Boolean(item),
    `status ${products.status}`
  );

  if (!item) {
    report();
    return;
  }

  const detail = await api(`/api/mobile/products/${encodeURIComponent(item.productId)}`);
  const product = detail.json?.data;
  check(
    "GET /products/:productId",
    detail.status === 200 && product?.id === item.id,
    `status ${detail.status}`
  );
  check(
    "detail carries signed variant URLs",
    Boolean(product?.variants?.[0]?.frontImgUrl?.startsWith("http"))
  );

  const related = await api(
    `/api/mobile/products/${encodeURIComponent(item.productId)}/related?limit=4`
  );
  check(
    "GET /products/:productId/related",
    related.status === 200 && Array.isArray(related.json?.data?.items),
    `status ${related.status}`
  );

  if (item.brandSlug) {
    const brand = await api(`/api/mobile/brands/${encodeURIComponent(item.brandSlug)}`);
    check(
      "GET /brands/:slugOrId",
      brand.status === 200 && brand.json?.data?.brand?.id,
      `status ${brand.status}`
    );
  }

  const variant = product?.variants?.[0] || {};
  const cart = await api("/api/mobile/cart/validate", {
    method: "POST",
    body: {
      items: [
        {
          productId: item.id,
          quantity: 2,
          // A tampered price: the server must replace it with Product.price.
          price: 1,
          color: variant.color,
          fit: variant.fitType,
          size: "M",
        },
      ],
      couponCode: "SAVE10",
    },
  });
  const totals = cart.json?.data;
  check(
    "POST /cart/validate re-prices from DB",
    cart.status === 200 && totals?.items?.[0]?.unitPrice === item.price,
    `status ${cart.status}`
  );
  check(
    "POST /cart/validate applies coupon",
    totals?.discount > 0 && totals?.grand < totals?.subtotal
  );
  check(
    "POST /cart/validate returns partial payment rule",
    typeof totals?.partialPayment?.available === "boolean"
  );

  const sign = await api("/api/mobile/images/sign", {
    method: "POST",
    body: { keys: [variant.frontImg, "not/a-public-key.png"] },
  });
  const urls = sign.json?.data?.urls || {};
  check(
    "POST /images/sign signs known key and blocks unknown key",
    sign.status === 200 && Boolean(urls[variant.frontImg]) && urls["not/a-public-key.png"] === null,
    `status ${sign.status}`
  );

  const anonOrders = await api("/api/mobile/orders");
  check("GET /orders without token → 401", anonOrders.status === 401);

  const anonMe = await api("/api/mobile/auth/me");
  check("GET /auth/me without token → 401", anonMe.status === 401);

  let tokens = null;
  if (REGISTER) {
    console.log("\nauth (disposable account)");
    const registered = await api("/api/mobile/auth/register", {
      method: "POST",
      body: {
        name: "Mobile Smoke",
        email: EMAIL,
        password: PASSWORD,
        confirmPassword: PASSWORD,
      },
    });
    check(
      "POST /auth/register",
      registered.status === 201 && Boolean(registered.json?.data?.accessToken),
      `status ${registered.status} ${registered.json?.error || ""}`
    );
    tokens = registered.json?.data || null;
    if (tokens) console.log(`        created ${EMAIL}`);
  } else if (process.env.SMOKE_EMAIL) {
    console.log("\nauth (existing account)");
    const login = await api("/api/mobile/auth/login", {
      method: "POST",
      body: { identifier: EMAIL, password: PASSWORD },
    });
    check(
      "POST /auth/login",
      login.status === 200 && Boolean(login.json?.data?.accessToken),
      `status ${login.status}`
    );
    tokens = login.json?.data || null;
  }

  if (tokens?.accessToken) {
    const me = await api("/api/mobile/auth/me", { token: tokens.accessToken });
    check(
      "GET /auth/me",
      me.status === 200 && me.json?.data?.id,
      `status ${me.status}`
    );

    const addresses = await api("/api/mobile/addresses", { token: tokens.accessToken });
    check(
      "GET /addresses",
      addresses.status === 200 && Array.isArray(addresses.json?.data?.addresses),
      `status ${addresses.status}`
    );

    const orders = await api("/api/mobile/orders", { token: tokens.accessToken });
    check(
      "GET /orders",
      orders.status === 200 && Array.isArray(orders.json?.data?.orders),
      `status ${orders.status}`
    );

    const refreshed = await api("/api/mobile/auth/refresh", {
      method: "POST",
      body: { refreshToken: tokens.refreshToken },
    });
    check(
      "POST /auth/refresh",
      refreshed.status === 200 && Boolean(refreshed.json?.data?.accessToken),
      `status ${refreshed.status}`
    );

    const badRefresh = await api("/api/mobile/auth/refresh", {
      method: "POST",
      body: { refreshToken: "not-a-token" },
    });
    check("POST /auth/refresh with garbage → 401", badRefresh.status === 401);
  }

  report();
}

function report() {
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error("\nSmoke test crashed:", err);
  process.exit(1);
});
