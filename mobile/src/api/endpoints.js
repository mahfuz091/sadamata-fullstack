import { api, qs } from "./client";

export const authApi = {
  login: (identifier, password) =>
    api("/api/mobile/auth/login", { method: "POST", body: { identifier, password } }),
  register: (payload) =>
    api("/api/mobile/auth/register", { method: "POST", body: payload }),
  me: () => api("/api/mobile/auth/me", { auth: true }),
  logout: () =>
    api("/api/mobile/auth/logout", { method: "POST", auth: true }).catch(() => null),
};

export const catalogApi = {
  home: () => api("/api/mobile/home"),
  products: (params = {}) =>
    api(
      `/api/mobile/products${qs({
        ...params,
        cursor: params.cursor ? JSON.stringify(params.cursor) : undefined,
      })}`
    ),
  product: (productId) =>
    api(`/api/mobile/products/${encodeURIComponent(productId)}`),
  categories: () => api("/api/mobile/categories"),
  categoryProducts: (slug, params = {}) =>
    api(`/api/mobile/categories/${encodeURIComponent(slug)}/products${qs(params)}`),
  brands: (params = {}) => api(`/api/mobile/brands${qs(params)}`),
  brand: (slug, params = {}) =>
    api(`/api/mobile/brands/${encodeURIComponent(slug)}${qs(params)}`, {
      auth: Boolean(params.token),
    }),
};

export const cartApi = {
  validate: (items, couponCode, paymentOption) =>
    api("/api/mobile/cart/validate", {
      method: "POST",
      body: { items, couponCode, paymentOption },
    }),
  signImages: (keys) =>
    api("/api/mobile/images/sign", { method: "POST", body: { keys } }),
};

export const checkoutApi = {
  session: (body, { auth = false } = {}) =>
    api("/api/mobile/checkout/session", { method: "POST", body, auth }),
};

export const orderApi = {
  list: (page = 1, pageSize = 20) =>
    api(`/api/mobile/orders${qs({ page, pageSize })}`, { auth: true }),
  get: (id, tranId) =>
    api(`/api/mobile/orders/${id}${qs({ tran: tranId })}`, {
      auth: !tranId,
    }),
  status: (id, tranId) =>
    api(`/api/mobile/orders/${id}/status${qs({ tran: tranId })}`, {
      auth: !tranId,
    }),
};

export const addressApi = {
  list: () => api("/api/mobile/addresses", { auth: true }),
  create: (body) =>
    api("/api/mobile/addresses", { method: "POST", body, auth: true }),
};
