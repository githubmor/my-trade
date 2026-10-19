# فهرست مستندات

این فایل فقط مسیر سند مرتبط را پیدا می‌کند؛ لازم نیست همهٔ اسناد را برای یک درخواست بخوانی. قواعد اجرایی مشترک در [`AGENTS.md`](../AGENTS.md) است. مستندات، وضعیت پیاده‌سازی را تضمین نمی‌کنند؛ برای تغییر کد، مصرف‌کننده‌ها و رفتار واقعی را بررسی کن.

## انتخاب بر اساس موضوع

| موضوع کار | مستندات پیشنهادی |
| --- | --- |
| نیازمندی یا محدوده محصول | [`00-project-overview.md`](00-project-overview.md)، [`01-product-requirements.md`](01-product-requirements.md) |
| مرزبندی یا تغییر معماری | [`02-system-architecture.md`](02-system-architecture.md) |
| Schema، Query یا دادهٔ دیتابیس | [`03-database-design.md`](03-database-design.md) |
| دریافت، نرمال‌سازی یا تاریخچهٔ بازار | [`04-market-data-foundation.md`](04-market-data-foundation.md)، در صورت ارتباط [`05-data-quality-and-adjustments.md`](05-data-quality-and-adjustments.md) |
| تعدیل قیمت | [`05-data-quality-and-adjustments.md`](05-data-quality-and-adjustments.md)، همراه با سند بازار، دیتابیس یا بک‌تست در صورت اثر |
| Features و Indicators | [`06-market-features-and-indicators.md`](06-market-features-and-indicators.md) |
| Signals | [`07-signal-engine.md`](07-signal-engine.md) |
| Strategies | [`08-strategy-engine.md`](08-strategy-engine.md) |
| Backtesting | [`09-backtesting-engine.md`](09-backtesting-engine.md) |
| APIها | [`11-api-reference.md`](11-api-reference.md) |
| Worker و Job | [`12-background-workers-and-jobs.md`](12-background-workers-and-jobs.md) |
| روش اعتبارسنجی | [`13-testing-and-validation.md`](13-testing-and-validation.md)، فقط بخش متناسب با تغییر |
| تصمیم‌ها یا اولویت آینده | [`15-roadmap-and-decisions.md`](15-roadmap-and-decisions.md)، وقتی درخواست درباره تصمیم یا برنامه است |

در تغییر چندبخشی، فقط اسناد حوزه‌هایی را بخوان که واقعاً تحت تأثیرند. برای تغییر کوچک UI یا متن، نیازی به مطالعهٔ مستند دیتابیس یا Worker نیست.

## نکته‌های مسیریابی

- App Router فعال در `src/app/` است؛ پیش از افزودن Route، مسیرهای موجود را بررسی کن.
- جست‌وجوی کد و مصرف‌کننده‌ها را از فایل یا Route مرتبط شروع کن؛ از `rg` و `rg --files` برای یافتن ارجاع‌ها استفاده کن.
- اگر سندی با کد یا Schema واقعی اختلاف دارد، واقعیت را از کد و در صورت نیاز از دیتابیس بررسی و اختلاف مهم را گزارش کن.
- مستند را وقتی به‌روزرسانی کن که رفتار، قرارداد یا تصمیم ماندگار تغییر کند؛ توضیح پیاده‌سازی گذرا را به سند معماری اضافه نکن.
