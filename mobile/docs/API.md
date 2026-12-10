# Sadamata mobile API

REST endpoints under `frontend/src/app/api/mobile/**` for the Expo app. They call the
same server-side cores as the website (`src/lib/*`), so prices, coupons, partial
payment, settlement and SSLCommerz behaviour stay single-sourced.

Base URL: `http://localhost:3000` (dev) · `https://sadamata.com` (prod).
All responses are JSON.

```json
{ "ok": true, "data": { } }
{ "ok": false, "error": "Human readable message", "code": "MACHINE_CODE" }
```

`code` is only present on errors. HTTP status codes are meaningful (400, 401, 403,
404, 409, 415, 429, 500, 502).

## Auth

Access tokens are HS256 JWTs signed with `AUTH_SECRET` (issuer `sadamata-mobile`,
audience `sadamata-app`). Send them on every protected call:

```
Authorization: Bearer <accessToken>
```

| Token | TTL | Env |
|---|---|---|
| Access | 60 min | `MOBILE_ACCESS_SECONDS` |
| Refresh | 60 days | `MOBILE_REFRESH_SECONDS` |

Refresh tokens are **stateless**: logout is the client deleting its tokens. There is
no server-side revocation until a refresh-token table is added.

Rate limits (per IP, plus identifier where noted, fixed window):

| Route | Limit |
|---|---|
| `POST /auth/login` | 10 / 10 min per IP and per identifier |
| `POST /auth/register` | 5 / hour |
| `POST /auth/forgot-password`, `/auth/reset-password` | 5 / 15 min |
| `POST /auth/refresh` | 30 / 10 min |
| `POST /reviews` | 10 / hour per user |

Optional env: `MOBILE_ALLOWED_ORIGINS` — comma-separated origins allowed through CORS
(only relevant for Expo web; native apps send no Origin).

### POST `/api/mobile/auth/register`

```json
{ "name": "Rahim", "email": "rahim@example.com", "phone": "01712345678",
  "password": "secret123", "confirmPassword": "secret123" }
```

`email` or `phone` is enough. `confirmPassword` defaults to `password` if omitted.
Role is always `USER`; an `ADMIN` can never be self-assigned.

`201`:

```json
{ "ok": true, "data": {
  "user": { "id": "...", "name": "Rahim", "email": "...", "phone": "...", "role": "USER", "profileImage": null, "isActive": true },
  "accessToken": "...", "refreshToken": "...", "expiresIn": 3600
} }
```

Errors: `409 ALREADY_EXISTS`, `400 VALIDATION_ERROR`.

### POST `/api/mobile/auth/login`

```json
{ "identifier": "rahim@example.com", "password": "secret123" }
```

`identifier` is an email **or** a phone number. `200` → same `{user, accessToken,
refreshToken, expiresIn}` shape. Wrong credentials: `401 INVALID_CREDENTIALS`.

```bash
curl -s -X POST http://localhost:3000/api/mobile/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"customer@example.com","password":"secret123"}'
```

### POST `/api/mobile/auth/refresh`

```json
{ "refreshToken": "..." }
```

`200` → `{user, accessToken, refreshToken, expiresIn}`. Invalid/expired: `401 UNAUTHORIZED`.

### POST `/api/mobile/auth/logout`

No body. `200 { "message": "Signed out" }`. The client must delete both tokens.

### POST `/api/mobile/auth/forgot-password`

```json
{ "email": "rahim@example.com" }
```

Always `200` with a neutral message (no account enumeration). Sends the same reset
email the website sends; the link opens the website reset page.

### POST `/api/mobile/auth/reset-password`

```json
{ "token": "...", "email": "rahim@example.com", "password": "newsecret", "confirmPassword": "newsecret" }
```

Minimum 8 characters. `200 { "message": "Password updated. You can sign in now." }`.
Invalid/expired token: `400 INVALID_TOKEN`.

### GET `/api/mobile/auth/me` (auth)

`200`:

```json
{ "ok": true, "data": {
  "id": "...", "name": "...", "email": "...", "phone": "...", "role": "USER",
  "profileImage": "profile-images/...", "profileImageUrl": "https://...signed",
  "isActive": true,
  "profile": { "firstName": "...", "lastName": "...", "dateOfBirth": "...", "email": "...", "phone": "...", "country": "...", "address": "...", "zipCode": "..." },
  "addresses": [ { "id": "...", "firstName": "...", "isDefault": true } ]
} }
```

`profile` is `null` until the account saves one.

### PATCH `/api/mobile/auth/me` (auth)

Partial body: `firstName, lastName, dateOfBirth, email, phone, country, address, zipCode`.
Missing fields fall back to the stored profile. Creating a profile for the first time
requires `dateOfBirth`.

`200` → `{user, profile}`.

### POST `/api/mobile/auth/me/avatar` (auth, multipart)

Field `file`. Max ~5 MB is enforced by the client; the server keeps the website's
extension allowlist. `200` → `{ "profileImageUrl": "https://...signed" }`.

## Catalog

### GET `/api/mobile/home`

One aggregated call for the home tab: categories, featured, best sellers, new
arrivals and brands for the four home sections (`music`, `movies`, `drama`,
`bangladesh`).

```json
{ "ok": true, "data": {
  "categories": [ { "id": "...", "name": "Music", "slug": "music", "sortOrder": 4 } ],
  "featured": [ /* product cards */ ], "bestSellers": [ ... ], "newArrivals": [ ... ],
  "brands": { "music": { "category": {...}, "items": [ /* brand cards */ ] }, "...": {} }
} }
```

Brand cards never include the owner's email. `featured` can be empty when no product
carries the `featured` tag.

### GET `/api/mobile/categories`

`200` → `{ "categories": [ { "id", "name", "slug", "sortOrder", "_count": { "products", "Brand" } } ] }`.

### GET `/api/mobile/products`

Cursor search/list. Query params: `q, slug, brandId, minPrice, maxPrice, color,
fitType` (`MEN|WOMEN|YOUTH`), `tag, sort, cursor, pageSize` (1–48, default 12).
`sort`: `relevance` (default), `newest`, `oldest`, `price_asc`, `price_desc`.

`200` → `{ items, hasMore, nextCursor, pageSize }`. Pass `nextCursor` back as a
**JSON string** in the next request:

```bash
curl -s "http://localhost:3000/api/mobile/products?q=shirt&sort=price_asc&pageSize=12"
curl -s "http://localhost:3000/api/mobile/products?cursor=%7B%22id%22%3A%22...%22%2C%22createdAt%22%3A%222026-12-09T09%3A21%3A45.591Z%22%7D"
```

Each item: `{ id, productId, title, description, price, brandId, brandSlug,
brandName, mockupName, visibility, variants: [{ color, fitType, frontImg, backImg,
frontImgUrl, backImgUrl, isActive }], tags }`. `id` is the DB id used by cart lines;
`productId` is the public slug used by the detail route and deep links.

### GET `/api/mobile/products/:productId`

`:productId` is the public product slug. `200` → the product with `Brand`, `User`,
`Mockup`, `features`, `tags`, active `variants` (each with `frontImgUrl` /
`backImgUrl`), `reviews` (each with `mediaUrl`), plus `salesRank:
{ rank, totalUnitsSold }`. `404 NOT_FOUND` when not found.

### GET `/api/mobile/products/:productId/related?limit=8`

`200` → `{ items }` (max 24).

### GET `/api/mobile/categories/:slug/products`

Page pagination (unlike the cursor list). Params: `page` (1+), `pageSize` (1–48,
default 24), `q`, `brandId`, `sort` (`newest|oldest|price_asc|price_desc|title_asc|title_desc|best_selling`),
`fitType` and `colors` (repeat or comma-separated: `fitType=MEN,WOMEN`).

`200` → `{ found, kind, category, page, pageSize, total, totalPages, items }`;
`404 NOT_FOUND` for an unknown slug.

### GET `/api/mobile/brands`

With `categorySlug=music` → the website's category brand listing.
Without it → all active brands.

Params: `categorySlug, page, pageSize, q, sort` (`newest|oldest|name_asc|name_desc`).

`200` → `{ found, page, pageSize, total, totalPages, items: [brandCard] }`:

```json
{ "id": "...", "name": "Hkr Rasel", "brandSlug": "hkr-rasel", "isExclusive": false,
  "bannerImageUrl": "https://...", "profileImageUrl": "https://...", "previewUrl": "https://...",
  "productCount": 4, "followerCount": 0, "category": { "id": "...", "name": "Music", "slug": "music" } }
```

### GET `/api/mobile/brands/:slugOrId`

`:slugOrId` accepts `brandSlug` or the brand id. Params: `page`, `pageSize`.

`200`:

```json
{ "brand": { "...": "brand row with signed bannerImage / user.profileImage" },
  "products": [ /* product cards */ ],
  "page": 1, "pageSize": 24, "total": 4, "totalPages": 1,
  "isFollowing": false, "followerCount": 3 }
```

`isFollowing` is `false` when no token is sent.

### POST `/api/mobile/brands/:id/follow` (auth)

Toggles follow for the current user. `200` → `{ "success": true, "isFollowing": true }`.

## Cart

Carts live on the device. The server only validates and prices them.

### POST `/api/mobile/cart/validate`

```json
{ "items": [ { "productId": "<Product.id>", "quantity": 2,
               "color": "#fff", "fit": "MEN", "size": "M" } ],
  "couponCode": "SAVE10",
  "paymentOption": "FULL" }
```

`price`/`unitPrice` may be sent but is **ignored**: every line is re-priced from
`Product.price`. Lines whose product is inactive, hidden, or has no matching active
color/fit variant are returned in `removed` instead of being charged.

`200`:

```json
{ "ok": true, "data": {
  "currency": "BDT",
  "items": [ { "productId": "...", "productTitle": "...", "unitPrice": 990, "quantity": 2, "color": "#fff", "size": "M", "fit": "MEN" } ],
  "removed": [],
  "couponCode": "SAVE10", "rate": 0.1,
  "subtotal": 1980, "discount": 198, "tax": 198, "shippingFee": 0, "grand": 1782,
  "partialPayment": { "available": true, "percent": 2, "option": "FULL", "payableNow": 1782, "dueNow": 0 }
} }
```

Coupons: `SAVE10` 10%, `SAVE20` 20%, `WELCOME5` 5%. `tax` is recorded but not charged
(same as the website). Shipping is 0. `partialPayment.percent` comes from the admin
`PartialPaymentRule`, never from the request.

```bash
curl -s -X POST http://localhost:3000/api/mobile/cart/validate \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":"<Product.id>","quantity":2,"color":"#fff","fit":"MEN","size":"M"}],"couponCode":"SAVE10"}'
```

### POST `/api/mobile/images/sign`

Cart/order images are stored as S3 keys. Sign them in one batch:

```json
{ "keys": ["products/.../front.png", "not/a/public-key.png"] }
```

`200` → `{ "urls": { "products/.../front.png": "https://...signed", "not/a/public-key.png": null } }`.
Only keys that already appear on a public product/mockup variant are signed. Max 100
keys. URLs expire in 1 hour; re-sign when an image fails to load.

## Checkout & payment

### POST `/api/mobile/checkout/session`

Auth optional. Send `addressId` when signed in, or `guest` when not.

```json
{ "items": [ { "productId": "<Product.id>", "quantity": 1, "color": "#fff", "fit": "MEN", "size": "M" } ],
  "couponCode": "SAVE10",
  "paymentOption": "FULL",
  "addressId": "<UserAddress.id>" }
```

Guest variant:

```json
{ "items": [ ... ],
  "guest": { "firstName": "Rahim", "lastName": "Uddin", "phone": "01712345678",
             "email": "rahim@example.com", "address": "Mirpur 1216, Dhaka", "zipCode": "1216" } }
```

`201`:

```json
{ "ok": true, "data": { "url": "https://sandbox.sslcommerz.com/...", "orderId": "<cuid>", "tranId": "tran_..." } }
```

The order is created `PENDING` and priced server-side. The app opens `url` with
`WebBrowser.openAuthSessionAsync(url, "sadamata://payment")`.

Return URLs (mobile channel) redirect to:

- `sadamata://payment/success?tran=...`
- `sadamata://payment/failed?tran=...&reason=validation_failed` (gateway rejected validation)
- `sadamata://payment/cancelled?tran=...`

The existing webhooks remain the source of truth: `/api/sslcz/success` validates with
SSLCommerz, marks `PAID`, records `paidAmount` and runs `settleOrderEarnings`. The app
should poll the status endpoint after the browser closes, since a deep link can be missed.

```bash
curl -s -X POST http://localhost:3000/api/mobile/checkout/session \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{"items":[{"productId":"<Product.id>","quantity":1,"color":"#fff","fit":"MEN","size":"M"}],"paymentOption":"FULL","addressId":"<addressId>"}'
```

Errors: `400 EMPTY_CART`, `400 INVALID_TOTAL`, `400 INVALID_ADDRESS` (`addressId`
missing, guest fields missing), `400 INVALID_PHONE`.

## Orders

### GET `/api/mobile/orders` (auth)

Params: `page` (1+), `pageSize` (1–48, default 20).

`200` → `{ orders, productImages, productLinks, page, pageSize, total, hasMore }`.
`productImages` maps `orderItemId → signed URL`; `productLinks` maps
`Product.id → public productId`.

Each order is decimal-safe (`numbers`, ISO dates) and includes `items` with
`ProductReview`, plus `address`, `guestAddress`, `payment`.

### GET `/api/mobile/orders/:id`

Auth **or** guest `?tran=<tranId>`. A signed-in user only sees their own orders; a
guest must supply the `tranId` returned by checkout.

`200` → `{ order, productImages, productLinks }`; `404 NOT_FOUND`; `401` when neither
a token nor `tran` is provided.

```bash
curl -s "http://localhost:3000/api/mobile/orders/<orderId>?tran=tran_..."   # guest
curl -s "http://localhost:3000/api/mobile/orders/<orderId>" -H "Authorization: Bearer $TOKEN"
```

### GET `/api/mobile/orders/:id/status`

Same access rules as the detail route. Returns
`{ id, tranId, status, paymentOption, paidAmount, dueAmount, grandTotal, updatedAt }`.
Poll this every ~2 s for ~90 s after returning from the gateway.

Statuses: `PENDING`, `PAID`, `FAILED`, `CANCELLED`, `SHIPPED`, `COMPLETED`, `RETURNED`.
There is no courier tracking number in the database; show the status timeline.

## Addresses (auth)

### GET `/api/mobile/addresses`

`200` → `{ addresses: [ { id, firstName, lastName, phone, email, address, zipCode, isDefault } ] }`,
default first.

### POST `/api/mobile/addresses`

```json
{ "firstName": "Rahim", "lastName": "Uddin", "phone": "01712345678",
  "email": "rahim@example.com", "address": "Mirpur 1216, Dhaka", "zipCode": "1216",
  "isDefault": true }
```

`201` → `{ address }`. Phone is normalised to `01XXXXXXXXX`.

### PATCH `/api/mobile/addresses/:id`

Any subset of the fields above. `isDefault: true` promotes it (and demotes the old
default). `200` → `{ address }`.

### DELETE `/api/mobile/addresses/:id`

`200 { "deleted": true }`. `409 IN_USE` when past orders reference the address — the
app should offer to edit instead.

## Reviews (auth, multipart)

### POST `/api/mobile/reviews`

Fields: `productId`, `orderItemId`, `rating` (1–5), `comment`, optional `media`
(image ≤2 MB video limit / image). Review is allowed only for a `COMPLETED` order item
owned by the caller. One review per order item; resubmitting edits it. There is no
moderation flag, so it appears publicly immediately (same as the site).

`201` → `{ review: { id, rating, comment, mediaKey, mediaType, mediaUrl, createdAt, updatedAt } }`.

Errors: `403 NOT_REVIEWABLE`, `404 NOT_FOUND`, `400 INVALID_MEDIA`.

```bash
curl -s -X POST http://localhost:3000/api/mobile/reviews \
  -H "Authorization: Bearer $TOKEN" \
  -F productId=<Product.id> -F orderItemId=<OrderItem.id> -F rating=5 \
  -F comment="Great quality" -F media=@photo.jpg
```

## Rate limiting & CORS

The limiter is in-process (`src/lib/rateLimit.js`). With multiple PM2 workers it is
per worker; move it to Redis before scaling horizontally. Native requests ignore CORS;
`MOBILE_ALLOWED_ORIGINS` exists for Expo web only.

## Quick end-to-end check

```bash
API_BASE_URL=http://localhost:3000 node mobile/scripts/smoke-api.mjs
API_BASE_URL=http://localhost:3000 SMOKE_EMAIL=you@example.com SMOKE_PASSWORD=secret node mobile/scripts/smoke-api.mjs
API_BASE_URL=http://localhost:3000 SMOKE_REGISTER=1 node mobile/scripts/smoke-api.mjs   # creates a disposable account
```
