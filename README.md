# Investment Intelligence Platform

پلتفرمی برای دریافت و تحلیل داده‌های بازار سرمایه ایران. کد برنامه در `src/` و مستندات توسعه در `docs/` نگهداری می‌شوند.

## شروع سریع

```bash
npm ci
npm run dev
```

برای اجرای برنامه به تنظیمات محلی دیتابیس نیاز است؛ راه‌اندازی Docker و پایگاه داده در [`infrastructure/docker-compose.yml`](infrastructure/docker-compose.yml) و قراردادهای Schema در [`docs/03-database-design.md`](docs/03-database-design.md) آمده است. اطلاعات اتصال را از فایل محیطی محلی بگیر و در مخزن ثبت نکن.

## ساختار کد

- `src/app/`: صفحات و APIهای Next.js
- `src/components/`: اجزای رابط کاربری
- `src/lib/sources/`, `collectors/`, `normalizers/`, `importers/`: دریافت و ورود داده
- `src/lib/market/`: محاسبات، repositoryها، استراتژی و بک‌تست
- `src/workers/`: پردازش‌های پس‌زمینه
- `infrastructure/`: پیکربندی زیرساخت محلی

## فرمان‌ها

فرمان‌های موجود و workerها در [`package.json`](package.json) تعریف شده‌اند. برای lint از `npm run lint` و برای build از `npm run build` استفاده کن. فرمان تست یا test suite را پیش از بررسی `package.json` فرض نکن.

## راهنمای عامل‌های کدنویسی

قواعد مشترک در [`AGENTS.md`](AGENTS.md) است. برای پیدا کردن فقط مستند مرتبط با یک کار، از [فهرست مستندات](docs/README.md) استفاده کن؛ لازم نیست همهٔ مستندات خوانده شوند.
