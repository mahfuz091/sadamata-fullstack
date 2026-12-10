import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.name = "ApiError";
    this.code = code || null;
    this.status = status || 0;
  }
}

function resolveBaseUrl() {
  const explicit = (process.env.EXPO_PUBLIC_API_URL || "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  // In development, talk to the local Next.js API on the Metro machine so the
  // app works against the local database. Set EXPO_PUBLIC_API_URL to override.
  if (__DEV__) {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      Constants.expoGoConfig?.debuggerHost ||
      Constants.manifest2?.extra?.expoGo?.debuggerHost ||
      "";
    const host = String(hostUri).split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:3000`;
    }
    return "http://localhost:3000";
  }

  // Release builds use the production frontend/API on the AWS VPS.
  return "https://sadamata.com";
}

export const API_BASE_URL = resolveBaseUrl();

const ACCESS_KEY = "sadamata.access";
const REFRESH_KEY = "sadamata.refresh";

const webStore = {
  get: (key) => (typeof localStorage !== "undefined" ? localStorage.getItem(key) : null),
  set: (key, value) => {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
  },
  remove: (key) => {
    if (typeof localStorage !== "undefined") localStorage.removeItem(key);
  },
};

export const tokens = {
  async getAccess() {
    if (Platform.OS === "web") return webStore.get(ACCESS_KEY);
    return SecureStore.getItemAsync(ACCESS_KEY);
  },
  async getRefresh() {
    if (Platform.OS === "web") return webStore.get(REFRESH_KEY);
    return SecureStore.getItemAsync(REFRESH_KEY);
  },
  async set(accessToken, refreshToken) {
    if (Platform.OS === "web") {
      webStore.set(ACCESS_KEY, accessToken);
      webStore.set(REFRESH_KEY, refreshToken);
      return;
    }
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_KEY, accessToken),
      SecureStore.setItemAsync(REFRESH_KEY, refreshToken),
    ]);
  },
  async clear() {
    if (Platform.OS === "web") {
      webStore.remove(ACCESS_KEY);
      webStore.remove(REFRESH_KEY);
      return;
    }
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
    ]);
  },
};

async function rawFetch(path, { method = "GET", body, form, token } = {}) {
  const headers = {};
  let payload;

  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: payload,
  });

  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  return { res, json };
}

let refreshPromise = null;

async function refreshTokens() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await tokens.getRefresh();
      if (!refreshToken) return false;
      try {
        const { res, json } = await rawFetch("/api/mobile/auth/refresh", {
          method: "POST",
          body: { refreshToken },
        });
        if (!res.ok || !json?.ok) {
          await tokens.clear();
          return false;
        }
        await tokens.set(json.data.accessToken, json.data.refreshToken);
        return true;
      } catch {
        await tokens.clear();
        return false;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function api(path, options = {}) {
  const { auth = false, ...rest } = options;

  let token = auth ? await tokens.getAccess() : null;
  let { res, json } = await rawFetch(path, { ...rest, token });

  if (res.status === 401 && auth) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      token = await tokens.getAccess();
      ({ res, json } = await rawFetch(path, { ...rest, token }));
    }
  }

  if (!json || json.ok !== true) {
    const message = json?.error || `Request failed (${res.status})`;
    throw new ApiError(message, json?.code, res.status);
  }

  return json.data;
}

export function qs(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}
