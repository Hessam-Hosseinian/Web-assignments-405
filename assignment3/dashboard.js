import { request } from './api.js';
import { formatTime, resetReportDate, showReport } from './reports.js';

const urlTable = document.querySelector('#url-table');
const urlRows = document.querySelector('#url-rows');
const rowTemplate = document.querySelector('#url-row');
const urlCount = document.querySelector('#url-count');
const urlMessage = document.querySelector('#url-message');
const refreshButton = document.querySelector('#refresh-urls');
const addButton = document.querySelector('#add-url');
const reports = document.querySelector('#reports');
const reportSelect = document.querySelector('#report-url');
const dialog = document.querySelector('#url-dialog');
const urlForm = document.querySelector('#url-form');
const addressInput = document.querySelector('#url-address');
const intervalInput = document.querySelector('#url-interval');
const thresholdInput = document.querySelector('#url-threshold');
const saveButton = document.querySelector('#save-url');
const cancelButton = document.querySelector('#cancel-url');
const formMessage = document.querySelector('#url-form-message');
const numbers = new Intl.NumberFormat('fa-IR');
const statusNames = { up: 'در دسترس', down: 'قطع', pending: 'در انتظار' };
const urlLimit = 20;

let currentSession;
let monitors = [];
let editingId;

function showMessage(element, text, kind = '') {
  element.textContent = text;
  element.className = `message ${kind}`;
}

function setLoading(loading) {
  refreshButton.disabled = loading;
  addButton.disabled = loading || monitors.length >= urlLimit;
  for (const button of urlRows.querySelectorAll('.edit-url')) button.disabled = loading;
}

function selectReport(id) {
  reportSelect.value = id === undefined ? '' : String(id);
  for (const row of urlRows.rows) {
    const selected = row.dataset.id === reportSelect.value;
    row.querySelector('.row-url').setAttribute('aria-pressed', String(selected));
  }
  showReport(id, currentSession?.request);
}

function renderRow(monitor) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.dataset.id = monitor.id;

  const address = row.querySelector('.row-url');
  address.textContent = monitor.url;
  address.addEventListener('click', () => selectReport(monitor.id));

  const status = row.querySelector('.monitor-status');
  status.dataset.status = monitor.status;
  status.textContent = statusNames[monitor.status];

  row.querySelector('[data-field="interval"]').textContent = `${numbers.format(monitor.interval_seconds)} ثانیه`;
  row.querySelector('[data-field="threshold"]').textContent = numbers.format(monitor.failure_threshold);
  row.querySelector('[data-field="failures"]').textContent = numbers.format(monitor.consecutive_failures);
  row.querySelector('[data-field="last-check"]').textContent = monitor.last_checked_at
    ? formatTime(monitor.last_checked_at) : 'هنوز بررسی نشده';
  row.querySelector('[data-field="code"]').textContent = monitor.last_status_code ?? '—';
  const edit = row.querySelector('.edit-url');
  edit.setAttribute('aria-label', `ویرایش ${monitor.url}`);
  edit.addEventListener('click', () => openEditor(monitor));
  return row;
}

function renderMonitors(preferredId) {
  urlTable.hidden = monitors.length === 0;
  reports.hidden = urlTable.hidden;
  urlCount.textContent = `${numbers.format(monitors.length)} از ${numbers.format(urlLimit)} آدرس`;
  urlRows.replaceChildren(...monitors.map(renderRow));
  reportSelect.replaceChildren(...monitors.map(({ id, url }) => {
    const duplicate = monitors.some((monitor) => monitor.url === url && monitor.id !== id);
    return new Option(duplicate ? `${url} (#${id})` : url, id);
  }));
  const selected = monitors.find(({ id }) => id === preferredId) ?? monitors[0];
  selectReport(selected?.id);
}

async function refreshMonitors() {
  const session = currentSession;
  setLoading(true);
  showMessage(urlMessage, 'در حال دریافت آدرس‌ها…');
  try {
    const result = await session.request('/urls');
    if (session !== currentSession) return;
    monitors = result;
    renderMonitors(Number(reportSelect.value));
    showMessage(urlMessage, monitors.length ? '' : 'هنوز آدرسی ثبت نشده است.');
  } catch (error) {
    if (session === currentSession) showMessage(urlMessage, error.message, 'error');
  } finally {
    if (session === currentSession) setLoading(false);
  }
}

function setSaving(saving) {
  for (const input of urlForm.querySelectorAll('input, button')) input.disabled = saving;
}

function openEditor(monitor) {
  editingId = monitor?.id;
  setSaving(false);
  document.querySelector('#url-dialog-title').textContent = monitor ? 'ویرایش تنظیمات پایش' : 'ثبت آدرس جدید';
  addressInput.value = monitor?.url ?? '';
  addressInput.readOnly = Boolean(monitor);
  addressInput.setCustomValidity('');
  intervalInput.value = monitor?.interval_seconds ?? 30;
  thresholdInput.value = monitor?.failure_threshold ?? 3;
  showMessage(formMessage, '');
  dialog.showModal();
  (monitor ? intervalInput : addressInput).focus();
}

function isHttpAddress(value) {
  const parts = /^https?:\/\/([^/?#]+)([^#]*)(?:#([^#]*))?$/.exec(value);
  if (!parts) return false;
  const invalidCharacter = /[^a-z0-9._~:/?#\[\]@!$&'()*+,;=%-]/i;
  const invalidEscape = /%(?![a-f0-9]{2})/i;
  if (invalidCharacter.test(value) || invalidEscape.test(value)) return false;

  // Brackets are allowed around the host in an IPv6 address.
  const [, authority, pathAndQuery, fragment = ''] = parts;
  if (/[\[\]]/.test(pathAndQuery + fragment) || /[@\[\]].*@/.test(authority)) return false;

  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

urlForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const session = currentSession;
  const targetId = editingId;
  const creating = targetId === undefined;
  const body = {
    interval_seconds: intervalInput.valueAsNumber,
    failure_threshold: thresholdInput.valueAsNumber,
  };
  if (creating) {
    if (!isHttpAddress(addressInput.value)) {
      addressInput.setCustomValidity('یک آدرس معتبر با http:// یا https:// وارد کنید.');
      addressInput.reportValidity();
      return;
    }
    body.url = addressInput.value;
  }

  setSaving(true);
  showMessage(formMessage, 'در حال ذخیره…');
  try {
    const path = creating ? '/urls' : `/urls/${targetId}`;
    const saved = await session.request(path, { method: creating ? 'POST' : 'PATCH', body });
    if (session !== currentSession) return;
    if (!creating && saved.id !== targetId) {
      showMessage(formMessage, 'پاسخ سرور مربوط به آدرس دیگری است. تنظیمات جدول تغییر نکرد.', 'error');
      return;
    }
    monitors = monitors.filter(({ id }) => id !== saved.id);
    monitors.push(saved);
    monitors.sort((a, b) => a.id - b.id);
    renderMonitors(saved.id);
    setLoading(false);
    dialog.close();
    urlRows.querySelector(`[data-id="${saved.id}"] .row-url`).focus();
    showMessage(urlMessage, creating ? 'آدرس ثبت شد.' : 'تنظیمات پایش ذخیره شد.', 'success');
  } catch (error) {
    if (session === currentSession) showMessage(formMessage, error.message, 'error');
  } finally {
    if (session === currentSession) setSaving(false);
  }
});

addressInput.addEventListener('input', () => addressInput.setCustomValidity(''));
dialog.addEventListener('cancel', (event) => {
  if (saveButton.disabled) event.preventDefault();
});
cancelButton.addEventListener('click', () => dialog.close());
addButton.addEventListener('click', () => openEditor());
refreshButton.addEventListener('click', refreshMonitors);
reportSelect.addEventListener('change', () => selectReport(Number(reportSelect.value)));

export function startDashboard(token, onUnauthorized) {
  const controller = new AbortController();
  const session = {
    controller,
    async request(path, options = {}) {
      try {
        return await request(path, { ...options, token, signal: options.signal ?? controller.signal });
      } catch (error) {
        if (error.status === 401 && session === currentSession) onUnauthorized();
        throw error;
      }
    },
  };
  currentSession = session;
  resetReportDate();
  refreshMonitors();
}

export function stopDashboard() {
  currentSession?.controller.abort();
  currentSession = undefined;
  if (dialog.open) dialog.close();
  monitors = [];
  renderMonitors();
  urlCount.textContent = '';
  showMessage(urlMessage, '');
  setLoading(false);
}
