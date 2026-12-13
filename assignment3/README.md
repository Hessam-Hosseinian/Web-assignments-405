<div dir="rtl" align="right">

# تمرین داشبورد پایش HTTP

داشبورد با HTML، CSS و JavaScript خام نوشته شده. از داخل پنل می‌شود آدرس ثبت کرد، تنظیمات پایش را تغییر داد و آمار روزانه و هشدارهای هر آدرس را دید. درخواست‌ها با <code dir="ltr">fetch</code> به سرور فرستاده می‌شوند.

## ساختار پروژه

<div dir="ltr" align="left">

```text
.
├── index.html           # فرم‌ها و داشبورد
├── styles.css           # ظاهر صفحه و چیدمان موبایل
├── app.js               # ثبت‌نام، ورود و خروج
├── dashboard.js         # فهرست، ثبت و ویرایش آدرس‌ها
├── reports.js           # آمار روزانه و هشدارها
├── api.js               # ارسال درخواست و رسیدگی به خطاهای HTTP
├── config.js            # آدرس پایهٔ API
└── http-monitor.yaml    # قرارداد OpenAPI
```

</div>

## اجرا

از پوشهٔ <code dir="ltr">assignment3</code>، سرور شبیه‌سازی‌شده را با Prism اجرا کنید. برای این دستور Node.js نسخهٔ ۲۴٫۱۸ یا جدیدتر لازم است.

<div dir="ltr" align="left">

```bash
npx --yes @stoplight/prism-cli@5.16.0 mock -h localhost http-monitor.yaml
```

</div>

در ترمینال دوم، از همان پوشه وب‌سرور محلی را اجرا کنید.

<div dir="ltr" align="left">

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

</div>

صفحه از آدرس <code dir="ltr">http://127.0.0.1:8000</code> باز می‌شود. برای امتحان ورود با mock می‌توانید از <code dir="ltr">demo_user</code> و <code dir="ltr">example-password</code> استفاده کنید. بعد از ورود، گزارش اولین آدرس باز می‌شود. تاریخ انتخابی برای آمار بر اساس UTC است.

Prism جواب‌های نمونهٔ <code dir="ltr">http-monitor.yaml</code> را برمی‌گرداند. مثلاً آمار نمونه مربوط به <code dir="ltr">2026-12-05</code> است. نتیجهٔ ثبت یا ویرایش از پاسخ همان درخواست در جدول نمایش داده می‌شود. با زدن «دریافت دوباره»، فهرست نمونه دوباره از Prism خوانده می‌شود و تغییرات قبلی در mock ماندگار نیستند.

## تغییر آدرس سرور

مقدار <code dir="ltr">API_BASE_URL</code> در فایل <code dir="ltr">config.js</code> به‌صورت پیش‌فرض <code dir="ltr">http://localhost:4010</code> است. برای اتصال به سرور تمرین بعدی، این مقدار را عوض کنید و صفحه را دوباره باز کنید. اگر رابط و API روی دو مبدأ جدا اجرا می‌شوند، API باید مبدأ رابط را در CORS مجاز کند.

توکن ورود در <code dir="ltr">sessionStorage</code> نگه داشته می‌شود و درخواست‌های داشبورد با سرآیند <code dir="ltr">Authorization: Bearer &lt;token&gt;</code> می‌روند. با خروج یا دریافت پاسخ <code dir="ltr">401</code> از یکی از این مسیرها، توکن پاک می‌شود و فرم ورود دوباره نمایش داده می‌شود.

</div>
