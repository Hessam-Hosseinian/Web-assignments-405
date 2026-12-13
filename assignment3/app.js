import { request } from './api.js';
import { startDashboard, stopDashboard } from './dashboard.js';

const auth = document.querySelector('#auth');
const authTitle = document.querySelector('#auth-title');
const form = document.querySelector('#auth-form');
const username = document.querySelector('#username');
const password = document.querySelector('#password');
const submit = document.querySelector('#auth-submit');
const toggle = document.querySelector('#auth-toggle');
const message = document.querySelector('#auth-message');
const dashboard = document.querySelector('#dashboard');
const account = document.querySelector('#account');
const sessionKey = 'http-monitor-session';
let registering = false;

function showAuthMessage(text, kind = '') {
  message.textContent = text;
  message.className = `message ${kind}`;
}

function setAuthMode(mode) {
  registering = mode;
  authTitle.textContent = mode ? 'ساخت حساب' : 'ورود به پنل';
  submit.textContent = mode ? 'ثبت‌نام' : 'ورود';
  toggle.textContent = mode ? 'ورود' : 'ثبت‌نام';
  document.querySelector('#auth-prompt').textContent = mode ? 'حساب دارید؟' : 'حساب ندارید؟';
  password.autocomplete = mode ? 'new-password' : 'current-password';
  password.value = '';
  password.setCustomValidity('');
  showAuthMessage('');
}

function showDashboard(session) {
  document.querySelector('#account-name').textContent = session.username;
  account.hidden = false;
  auth.hidden = true;
  dashboard.hidden = false;
  document.querySelector('#dashboard-title').focus();
  startDashboard(session.token, () => signOut('نشست شما پایان یافته است. دوباره وارد شوید.'));
}

function signOut(text = '') {
  stopDashboard();
  sessionStorage.removeItem(sessionKey);
  account.hidden = true;
  dashboard.hidden = true;
  auth.hidden = false;
  setAuthMode(false);
  if (text) showAuthMessage(text, 'error');
  username.focus();
}

toggle.addEventListener('click', () => {
  setAuthMode(!registering);
  username.focus();
});

password.addEventListener('input', () => password.setCustomValidity(''));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const passwordLength = Array.from(password.value).length;
  if (passwordLength < 8 || passwordLength > 64) {
    password.setCustomValidity('گذرواژه باید بین ۸ تا ۶۴ کاراکتر باشد.');
    password.reportValidity();
    return;
  }

  const body = { username: username.value, password: password.value };
  submit.disabled = true;
  toggle.disabled = true;
  showAuthMessage('در حال ارسال درخواست…');
  try {
    if (registering) {
      await request('/users', { method: 'POST', body });
      setAuthMode(false);
      showAuthMessage('حساب ثبت شد. حالا می‌توانید وارد شوید.', 'success');
      password.focus();
    } else {
      const { access_token: token } = await request('/login', { method: 'POST', body });
      const session = { username: body.username, token };
      sessionStorage.setItem(sessionKey, JSON.stringify(session));
      form.reset();
      showAuthMessage('');
      showDashboard(session);
    }
  } catch (error) {
    showAuthMessage(error.message, 'error');
  } finally {
    submit.disabled = false;
    toggle.disabled = false;
  }
});

document.querySelector('#logout').addEventListener('click', () => signOut());

try {
  const session = JSON.parse(sessionStorage.getItem(sessionKey));
  if (session?.token) showDashboard(session);
} catch {
  sessionStorage.removeItem(sessionKey);
}
