const statsForm = document.querySelector('#stats-form');
const dateInput = document.querySelector('#stats-date');
const statsSubmit = document.querySelector('#stats-submit');
const statsResult = document.querySelector('#stats-result');
const statsMessage = document.querySelector('#stats-message');
const chart = document.querySelector('#stats-chart');
const alertsList = document.querySelector('#alerts-list');
const alertsMessage = document.querySelector('#alerts-message');
const numbers = new Intl.NumberFormat('fa-IR');
const utcTime = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'UTC',
});
let currentReport;

export function formatTime(value) {
  return utcTime.format(new Date(value));
}

function showMessage(element, text, error = false) {
  element.textContent = text;
  element.classList.toggle('error', error);
}

function renderStatistics(stats) {
  const { date, total_checks: total, successful_checks: successful, failed_checks: failed } = stats;
  document.querySelector('#result-date').textContent = date;
  document.querySelector('#total-checks').textContent = numbers.format(total);
  document.querySelector('#successful-checks').textContent = numbers.format(successful);
  document.querySelector('#failed-checks').textContent = numbers.format(failed);
  document.querySelector('#success-bar').style.width = total ? `${successful / total * 100}%` : '0';
  document.querySelector('#failure-bar').style.width = total ? `${failed / total * 100}%` : '0';
  chart.setAttribute('aria-label', `${numbers.format(successful)} بررسی موفق و ${numbers.format(failed)} بررسی ناموفق`);
  chart.hidden = total === 0;
  statsResult.hidden = false;
  showMessage(statsMessage, total === 0 ? 'در این روز بررسی‌ای ثبت نشده است.' : '');
}

async function loadStatistics() {
  const report = currentReport;
  if (!report || !statsForm.reportValidity()) return;
  const date = dateInput.value;
  const query = new URLSearchParams({ date });
  dateInput.disabled = true;
  statsSubmit.disabled = true;
  statsResult.hidden = true;
  showMessage(statsMessage, 'در حال دریافت آمار…');
  try {
    const stats = await report.request(`/urls/${report.id}/statistics?${query}`, { signal: report.signal });
    if (report !== currentReport) return;
    if (stats.url_id !== report.id || stats.date !== date) {
      showMessage(statsMessage, 'پاسخ سرور با آدرس یا تاریخ انتخاب‌شده مطابقت ندارد.', true);
      return;
    }
    renderStatistics(stats);
  } catch (error) {
    if (report === currentReport) showMessage(statsMessage, error.message, true);
  } finally {
    if (report === currentReport) {
      dateInput.disabled = false;
      statsSubmit.disabled = false;
    }
  }
}

async function loadAlerts(report) {
  showMessage(alertsMessage, 'در حال دریافت هشدارها…');
  try {
    const alerts = await report.request(`/urls/${report.id}/alerts`, { signal: report.signal });
    if (report !== currentReport) return;
    if (alerts.some((alert) => alert.url_id !== report.id)) {
      showMessage(alertsMessage, 'پاسخ سرور شامل هشدارهای آدرس دیگری است.', true);
      return;
    }

    for (const alert of alerts) {
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.dateTime = alert.created_at;
      time.dir = 'ltr';
      time.textContent = `${formatTime(alert.created_at)} UTC`;
      const counts = document.createElement('p');
      counts.textContent = `${numbers.format(alert.failure_count)} خطا، آستانهٔ ${numbers.format(alert.failure_threshold)}`;
      item.append(time, counts);
      alertsList.append(item);
    }
    showMessage(alertsMessage, alerts.length ? '' : 'هشداری ثبت نشده است.');
  } catch (error) {
    if (report === currentReport) showMessage(alertsMessage, error.message, true);
  }
}

export function resetReportDate() {
  dateInput.value = new Date().toISOString().slice(0, 10);
}

export function showReport(id, request) {
  currentReport?.controller.abort();
  currentReport = undefined;
  dateInput.disabled = false;
  statsSubmit.disabled = false;
  statsResult.hidden = true;
  alertsList.replaceChildren();
  showMessage(statsMessage, '');
  showMessage(alertsMessage, '');
  if (id === undefined) return;

  const controller = new AbortController();
  currentReport = { id, request, controller, signal: controller.signal };
  loadStatistics();
  loadAlerts(currentReport);
}

statsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadStatistics();
});

dateInput.addEventListener('input', () => {
  statsResult.hidden = true;
  showMessage(statsMessage, '');
});
