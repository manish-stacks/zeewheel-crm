import AsyncStorage from '@react-native-async-storage/async-storage';
import { BrandingInfo } from './types';

const TOKEN_KEY = 'af_auth_token';
const BASE_URL_KEY = 'af_api_base_url';

// Default local LAN placeholder (change directly from the Login screen gear icon!)
export const DEFAULT_BASE_URL = 'https://crm.zeewheel.com'; // 'http://192.168.1.10:3000';

let cachedToken: string | null = null;
let cachedBaseUrl: string | null = null;

export async function getBaseUrl(): Promise<string> {
  if (cachedBaseUrl) return cachedBaseUrl;
  const saved = await AsyncStorage.getItem(BASE_URL_KEY);
  cachedBaseUrl = (saved || DEFAULT_BASE_URL).replace(/\/+$/, '');
  return cachedBaseUrl;
}

export async function setBaseUrl(url: string): Promise<string> {
  const clean = url.trim().replace(/\/+$/, '');
  cachedBaseUrl = clean;
  await AsyncStorage.setItem(BASE_URL_KEY, clean);
  return clean;
}

export async function getToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
  return cachedToken;
}

export async function setToken(token: string | null): Promise<void> {
  cachedToken = token;
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const baseUrl = await getBaseUrl();
  const token = await getToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((opts.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const isFormData = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body && !isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, { ...opts, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Invalid server response (${res.status}). Check Server URL.`);
  }
  if (!res.ok || json?.ok === false) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export async function fetchBranding(): Promise<BrandingInfo> {
  return apiFetch<BrandingInfo>('/api/branding');
}
