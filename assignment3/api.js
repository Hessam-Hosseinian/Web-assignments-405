import { API_BASE_URL } from './config.js';

export async function request(path, { method = 'GET', body, token, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL.replace(/\/+$/, '')}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('ارتباط با سرور برقرار نشد. آدرس سرور و اتصال را بررسی کنید.');
  }

  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data;

  const status = response.status;
  let message = `درخواست انجام نشد (HTTP ${status}).`;
  if (response.ok) message = 'پاسخ سرور قابل خواندن نیست.';
  if (status === 400 || status === 422) message = 'سرور داده‌های درخواست را نپذیرفت.';
  if (status === 401) message = 'نام کاربری یا گذرواژه اشتباه است.';
  if (status === 404) message = 'آدرس مورد نظر پیدا نشد.';
  if (status === 409 && path === '/users') message = 'این نام کاربری قبلاً ثبت شده است.';
  if (status === 409 && path === '/urls') message = 'حداکثر ۲۰ آدرس می‌توانید ثبت کنید.';
  if (status >= 500) message = 'سرور نتوانست درخواست را انجام دهد. دوباره تلاش کنید.';
  throw Object.assign(new Error(message), { status });
}
