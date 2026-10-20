# Database Design

## 1. هدف و محدوده

این سند ساختار دیتابیس پلتفرم تحلیل بازار سرمایه ایران را مستند می‌کند؛ شامل Schemaها، جدول‌ها، Viewها، روابط، محدودیت‌ها و ایندکس‌ها.

مبنای مستند، ساختار فعلی دیتابیس PostgreSQL با نام `investment` است که از طریق `information_schema`، `pg_constraint`، `pg_indexes` و `pg_views` بررسی شده است.

این سند مرجع شناخت ساختار داده است. جزئیات منطق پردازش، قواعد کسب‌وکار و قراردادهای API در مستندات تخصصی مربوط به خودشان نگهداری می‌شوند.

## 2. Schemaها و نمای کلی

دیتابیس از دو Schema اصلی تشکیل شده است:

| Schema   | مسئولیت                                                                                       |
| -------- | --------------------------------------------------------------------------------------------- |
| `raw`    | ثبت اجرای دریافت داده، وضعیت دریافت هر نماد و نگهداری رکوردهای دریافتی از منابع               |
| `market` | نگهداری نمادها، قیمت‌های روزانه، ویژگی‌ها، اندیکاتورها، سیگنال‌ها، استراتژی‌ها و وضعیت پردازش |

ساختار بررسی‌شده در محیط توسعه در 2026-10-19 شامل **۱۹ جدول و ۲ View** است:

- `raw`: سه جدول
- `market`: شانزده جدول و دو View

## 3. نمای روابط اصلی

```mermaid
erDiagram
    INSTRUMENTS ||--o{ DAILY_PRICES : has
    SOURCE_RECORDS o|--o{ DAILY_PRICES : source
    INSTRUMENTS ||--o{ DAILY_FEATURES : has
    INSTRUMENTS ||--o{ DAILY_INDICATORS : has
    INSTRUMENTS ||--o{ DAILY_SIGNALS : has
    IMPORT_RUNS ||--o{ IMPORT_RUN_ITEMS : contains
    INSTRUMENTS ||--o{ IMPORT_RUN_ITEMS : imported_for
    STRATEGIES ||--o{ STRATEGY_RULES : defines
    STRATEGIES ||--o{ DAILY_STRATEGY_RESULTS : produces
    INSTRUMENTS ||--o{ DAILY_STRATEGY_RESULTS : evaluates
    STRATEGIES ||--o{ STRATEGY_PROCESSING_STATUS : tracks
    INSTRUMENTS ||--o{ STRATEGY_PROCESSING_STATUS : tracks
    INSTRUMENTS ||--o| SIGNAL_PROCESSING_STATUS : tracks
    STRATEGIES ||--o| STRATEGY_BATCH_CONTROL : controls
```

این نمودار روابط اصلی را نشان می‌دهد، نه تمام ستون‌ها یا تمام محدودیت‌های دیتابیس. ارتباط `source_records` با `daily_prices` از طریق `source_record_id` اختیاری است.

## 4. Schema: `raw`

### 4.1. `raw.import_runs`

ثبت اجرای فرایند دریافت داده از یک منبع.

| ستون                       | نوع         | توضیح                      |
| -------------------------- | ----------- | -------------------------- |
| `id`                       | bigint      | کلید اصلی                  |
| `source`                   | text        | منبع داده                  |
| `import_type`              | text        | نوع دریافت                 |
| `started_at`               | timestamptz | زمان شروع؛ پیش‌فرض `now()` |
| `finished_at`              | timestamptz | زمان پایان؛ nullable       |
| `status`                   | text        | وضعیت اجرا                 |
| `total_records`            | integer     | تعداد کل رکوردها           |
| `processed_records`        | integer     | تعداد پردازش‌شده           |
| `inserted_records`         | integer     | تعداد درج‌شده              |
| `failed_records`           | integer     | تعداد ناموفق               |
| `error_message`            | text        | پیام خطا؛ nullable         |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی   |

ایندکس‌ها و محدودیت‌ها:

- کلید اصلی روی `id`
- ایندکس یکتای جزئی `uq_active_historical_import_run` روی `(source, import_type)` برای اجراهایی که وضعیت آن‌ها `created`، `running` یا `paused` است.

این ایندکس از ثبت بیش از یک اجرای فعال با همان ترکیب منبع و نوع دریافت جلوگیری می‌کند.

### 4.2. `raw.import_run_items`

ثبت وضعیت دریافت هر نماد در یک اجرای دریافت.

| ستون                        | نوع         | توضیح                         |
| --------------------------- | ----------- | ----------------------------- |
| `id`                        | bigint      | کلید اصلی                     |
| `import_run_id`             | bigint      | ارجاع به اجرای دریافت         |
| `instrument_id`             | bigint      | ارجاع به نماد                 |
| `status`                    | text        | وضعیت آیتم؛ پیش‌فرض `pending` |
| `attempts`                  | integer     | تعداد تلاش‌ها                 |
| `total_records`             | integer     | تعداد کل رکوردها              |
| `processed_records`         | integer     | تعداد پردازش‌شده              |
| `error_message`             | text        | پیام خطا؛ nullable            |
| `started_at`, `finished_at` | timestamptz | زمان شروع و پایان؛ nullable   |
| `created_at`, `updated_at`  | timestamptz | زمان ایجاد و به‌روزرسانی      |

روابط و محدودیت‌ها:

- `import_run_id` به `raw.import_runs(id)` متصل است؛ حذف اجرای دریافت، آیتم‌های آن را نیز حذف می‌کند.
- `instrument_id` به `market.instruments(id)` متصل است.
- ترکیب `(import_run_id, instrument_id)` یکتا است.

ایندکس‌های مهم:

- `(import_run_id, status)`
- `(instrument_id)`

### 4.3. `raw.source_records`

نگهداری Payload دریافتی از منبع خارجی به‌همراه اطلاعات منشأ و زمان مشاهده.

| ستون            | نوع         | توضیح                         |
| --------------- | ----------- | ----------------------------- |
| `id`            | bigint      | کلید اصلی                     |
| `source`        | text        | منبع داده                     |
| `endpoint`      | text        | Endpoint یا مسیر دریافت       |
| `source_id`     | text        | شناسه رکورد در منبع؛ nullable |
| `instrument_id` | bigint      | شناسه نماد؛ nullable          |
| `observed_at`   | timestamptz | زمان مربوط به داده در منبع    |
| `fetched_at`    | timestamptz | زمان دریافت؛ پیش‌فرض `now()`  |
| `payload`       | jsonb       | داده دریافتی؛ الزامی          |
| `payload_hash`  | text        | هش Payload                    |
| `created_at`    | timestamptz | زمان ایجاد                    |

روابط و محدودیت‌ها:

- `instrument_id` به `market.instruments(id)` متصل است.
- ترکیب `(source, endpoint, source_id, payload_hash)` دارای ایندکس یکتا است.
- یکتایی فوق برای شناسایی رکوردهای تکراری با ترکیب مقادیر ذکرشده به کار می‌رود. رفتار دقیق آن در صورت `NULL` بودن `source_id` باید با قواعد PostgreSQL و داده واقعی در نظر گرفته شود.

ایندکس‌های دیگر:

- `(instrument_id)`
- `(observed_at)`
- `(source, endpoint)`

وجود این جدول به‌تنهایی تضمین نمی‌کند که داده‌ها هرگز تغییر یا حذف نمی‌شوند؛ چنین تضمینی باید در منطق برنامه یا محدودیت‌های تکمیلی پیاده‌سازی شود.

## 5. Schema: `market`

### 5.1. `market.instruments`

اطلاعات پایه نمادها و شناسه‌های موردنیاز برای اتصال به منبع داده.

| گروه                  | ستون‌ها                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------- |
| شناسه داخلی و منبع    | `id`, `source`, `source_id`                                                                 |
| مشخصات نماد           | `isin`, `symbol`, `name`, `instrument_type`, `market`                                       |
| زمان‌های شناسایی      | `first_seen_at`, `last_seen_at`                                                             |
| شناسه‌های تکمیلی منبع | `instrument_id`, `latin_symbol`, `latin_name`, `company_code`                               |
| کدهای بازار و گروه    | `flow`, `market_code`, `group_code`, `board_code`, `sector_code`, `sub_sector_code`, `yval` |
| زمان‌های سیستمی       | `created_at`, `updated_at`                                                                  |

محدودیت‌ها:

- کلید اصلی: `id`
- کلید یکتا: `(source, source_id)`

ایندکس‌های جست‌وجو:

- `instrument_id`
- `instrument_type`
- `isin`
- `market_code`
- `symbol`
- `yval`

در جداول وابسته، `instrument_id` به کلید داخلی `market.instruments.id` اشاره می‌کند؛ این ستون را نباید با ستون متنی `market.instruments.instrument_id` یکسان فرض کرد.

### 5.2. `market.daily_prices`

جدول اصلی تاریخچه قیمت روزانه. هر ردیف مربوط به یک نماد در یک تاریخ معاملاتی است.

| ستون                       | نوع         | توضیح                    |
| -------------------------- | ----------- | ------------------------ |
| `id`                       | bigint      | کلید اصلی                |
| `instrument_id`            | bigint      | شناسه داخلی نماد         |
| `trading_date`             | date        | تاریخ معاملاتی           |
| `open_price`               | numeric     | قیمت بازشدن              |
| `high_price`               | numeric     | بیشترین قیمت             |
| `low_price`                | numeric     | کمترین قیمت              |
| `close_price`              | numeric     | قیمت بسته‌شدن            |
| `last_price`               | numeric     | آخرین قیمت               |
| `previous_close`           | numeric     | قیمت پایانی قبلی         |
| `volume`                   | bigint      | حجم                      |
| `trade_count`              | bigint      | تعداد معاملات            |
| `trade_value`              | numeric     | ارزش معاملات             |
| `source_record_id`         | bigint      | رکورد منبع؛ nullable     |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی |

روابط و محدودیت‌ها:

- `instrument_id` به `market.instruments(id)` متصل است.
- `source_record_id` به `raw.source_records(id)` متصل است.
- ترکیب `(instrument_id, trading_date)` یکتا است.

ایندکس‌ها:

- `(trading_date)`
- `(instrument_id, trading_date)`
- ایندکس یکتای `(instrument_id, trading_date)`

**نکته:** وجود ستون‌های `close_price`، `last_price` و `previous_close` به معنی مشخص‌بودن قواعد تعدیل قیمت نیست. تعریف معنایی هر قیمت، منبع آن و وضعیت تعدیل باید در مستندات کیفیت داده و منطق نرمال‌سازی تعیین شود؛ از نام ستون به‌تنهایی نباید تعدیل‌شده یا تعدیل‌نشده بودن قیمت را نتیجه گرفت.

### 5.3. `market.daily_features`

ذخیره ویژگی‌های محاسبه‌شده برای هر نماد و تاریخ.

| گروه                 | ستون‌ها                                                                            |
| -------------------- | ---------------------------------------------------------------------------------- |
| شناسه و تاریخ        | `id`, `instrument_id`, `trading_date`                                              |
| تغییر قیمت و بازده   | `price_change`, `price_change_percent`, `daily_return`, `log_return`               |
| دامنه و موقعیت قیمت  | `intraday_range`, `intraday_range_percent`, `close_position`, `gap`, `gap_percent` |
| میانگین‌های متحرک    | `sma_5`, `sma_20`, `sma_50`                                                        |
| نوسان                | `volatility_5`, `volatility_20`, `volatility_50`                                   |
| تغییرات حجم          | `volume_change`, `volume_change_percent`                                           |
| نسبت حجم             | `volume_ratio_5`, `volume_ratio_20`, `volume_ratio_50`                             |
| تغییرات ارزش معاملات | `trade_value_change`, `trade_value_change_percent`                                 |
| زمان‌های سیستمی      | `created_at`, `updated_at`                                                         |

محدودیت‌ها:

- کلید اصلی: `id`
- کلید خارجی `instrument_id` به `market.instruments(id)` با `ON DELETE CASCADE`
- ترکیب `(instrument_id, trading_date)` یکتا است.

ایندکس‌ها:

- `(trading_date)`
- `(instrument_id, trading_date)`

### 5.4. `market.daily_indicators`

ذخیره مقادیر اندیکاتورهای تکنیکال برای هر نماد و تاریخ.

| گروه              | ستون‌ها                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| شناسه و تاریخ     | `id`, `instrument_id`, `trading_date`                                                                    |
| RSI و MACD        | `rsi_14`, `macd_12_26`, `macd_signal_9`, `macd_histogram`                                                |
| Bollinger Bands   | `bollinger_middle_20`, `bollinger_upper_20`, `bollinger_lower_20`                                        |
| ATR و Stochastic  | `atr_14`, `stochastic_k_14`, `stochastic_d_3`                                                            |
| ADX و جهت حرکت    | `adx_14`, `plus_di_14`, `minus_di_14`                                                                    |
| CCI و Williams %R | `cci_20`, `williams_r_14`                                                                                |
| MFI و Aroon       | `mfi_14`, `aroon_up_14`, `aroon_down_14`                                                                 |
| حجم و مومنتوم     | `obv`, `roc_14`                                                                                          |
| Ichimoku          | `ichimoku_tenkan_9`, `ichimoku_kijun_26`, `ichimoku_senkou_a`, `ichimoku_senkou_b`, `ichimoku_chikou_26` |
| Parabolic SAR     | `parabolic_sar`, `parabolic_sar_trend`                                                                   |
| زمان‌های سیستمی   | `created_at`, `updated_at`                                                                               |

محدودیت‌ها:

- کلید اصلی: `id`
- کلید خارجی `instrument_id` به `market.instruments(id)` با `ON DELETE CASCADE`
- ترکیب `(instrument_id, trading_date)` یکتا است.

ایندکس‌ها:

- `(trading_date)`
- `(instrument_id, trading_date)`

### 5.5. `market.daily_signals`

ذخیره سیگنال‌های محاسبه‌شده برای هر نماد و تاریخ.

| ستون                       | نوع         | توضیح                    |
| -------------------------- | ----------- | ------------------------ |
| `id`                       | bigint      | کلید اصلی                |
| `instrument_id`            | bigint      | شناسه نماد               |
| `trading_date`             | date        | تاریخ سیگنال             |
| `signal_code`              | varchar     | کد سیگنال                |
| `signal_type`              | varchar     | نوع سیگنال               |
| `signal_direction`         | smallint    | جهت سیگنال               |
| `signal_value`             | numeric     | مقدار؛ nullable          |
| `metadata`                 | jsonb       | اطلاعات تکمیلی؛ nullable |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی |

محدودیت‌ها:

- کلید خارجی `instrument_id` به `market.instruments(id)` با `ON DELETE CASCADE`
- ترکیب `(instrument_id, trading_date, signal_code)` یکتا است.

ایندکس‌ها:

- `(signal_code)`
- `(trading_date)`
- `(instrument_id, trading_date)`

این جدول خروجی سیگنال‌ها را نگه می‌دارد. تعریف قواعد استراتژی و ارزیابی عملکرد آن‌ها مسئولیت لایه‌های بعدی است.

### 5.6. `market.strategies`

اطلاعات پایه استراتژی‌ها.

| ستون                       | نوع         | توضیح                    |
| -------------------------- | ----------- | ------------------------ |
| `id`                       | bigint      | کلید اصلی                |
| `code`                     | varchar     | کد یکتای استراتژی        |
| `name`                     | varchar     | نام                      |
| `description`              | text        | توضیحات؛ nullable        |
| `version`                  | integer     | نسخه؛ پیش‌فرض `1`        |
| `status`                   | varchar     | وضعیت؛ پیش‌فرض `DRAFT`   |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی |

محدودیت‌ها:

- `code` یکتا است.
- `version > 0`
- وضعیت فقط می‌تواند یکی از `DRAFT`، `ACTIVE` یا `DISABLED` باشد.

### 5.7. `market.strategy_rules`

قواعد ورود و خروج استراتژی‌ها.

| ستون          | نوع         | توضیح                  |
| ------------- | ----------- | ---------------------- |
| `id`          | bigint      | کلید اصلی              |
| `strategy_id` | bigint      | شناسه استراتژی         |
| `phase`       | varchar     | مرحله قاعده            |
| `group_no`    | integer     | شماره گروه             |
| `signal_code` | varchar     | کد سیگنال مورد ارزیابی |
| `operator`    | varchar     | عملگر مقایسه           |
| `value`       | numeric     | مقدار مقایسه؛ nullable |
| `created_at`  | timestamptz | زمان ایجاد             |

محدودیت‌ها:

- `strategy_id` به `market.strategies(id)` با `ON DELETE CASCADE` متصل است.
- `group_no > 0`
- `phase` فقط `ENTRY` یا `EXIT` است.
- `operator` فقط یکی از مقادیر زیر است:
  - `EXISTS`
  - `NOT_EXISTS`
  - `VALUE_GT`
  - `VALUE_GTE`
  - `VALUE_LT`
  - `VALUE_LTE`
  - `VALUE_EQ`

ایندکس‌ها:

- `(strategy_id)`
- `(strategy_id, phase, group_no)`

ساختار فعلی ستون‌های لازم برای تعریف قواعد را نگه می‌دارد. معنای ترکیب گروه‌ها، ترتیب ارزیابی و رفتار دقیق هر عملگر باید در مستندات منطق استراتژی مشخص شود.

### 5.8. `market.daily_strategy_results`

ذخیره نتیجه روزانه ارزیابی استراتژی برای یک نماد.

| ستون                       | نوع         | توضیح                            |
| -------------------------- | ----------- | -------------------------------- |
| `id`                       | bigint      | کلید اصلی                        |
| `strategy_id`              | bigint      | شناسه استراتژی                   |
| `instrument_id`            | bigint      | شناسه نماد                       |
| `trading_date`             | date        | تاریخ معاملاتی                   |
| `entry`                    | boolean     | وجود نتیجه ورود؛ پیش‌فرض `false` |
| `exit`                     | boolean     | وجود نتیجه خروج؛ پیش‌فرض `false` |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی         |

روابط و محدودیت‌ها:

- `strategy_id` به `market.strategies(id)` با `ON DELETE CASCADE`
- `instrument_id` به `market.instruments(id)` با `ON DELETE CASCADE`
- ترکیب `(strategy_id, instrument_id, trading_date)` یکتا است.

ایندکس‌ها:

- `(instrument_id, trading_date)`
- `(strategy_id, trading_date)`
- ایندکس جزئی `(strategy_id, instrument_id, trading_date)` برای ردیف‌هایی که `entry = true` است.
- ایندکس جزئی `(strategy_id, instrument_id, trading_date)` برای ردیف‌هایی که `exit = true` است.

**محدوده این جدول:** این ساختار نتیجه روزانه ورود و خروج استراتژی را ثبت می‌کند. به‌تنهایی جدول معاملات انجام‌شده، موجودی پرتفوی، سود و زیان، کارمزد یا گزارش کامل بک‌تست محسوب نمی‌شود.

### 5.9. `market.processing_jobs`

ثبت و کنترل Jobهای پردازشی.

| ستون                                      | نوع         | توضیح                           |
| ----------------------------------------- | ----------- | ------------------------------- |
| `id`                                      | bigint      | کلید اصلی                       |
| `job_type`                                | varchar     | نوع پردازش                      |
| `target_id`                               | bigint      | هدف پردازش؛ nullable            |
| `status`                                  | varchar     | وضعیت؛ پیش‌فرض `CREATED`        |
| `stop_requested`                          | boolean     | درخواست توقف؛ پیش‌فرض `false`   |
| `started_at`, `completed_at`, `failed_at` | timestamptz | زمان‌های اجرای Job؛ nullable    |
| `error_message`                           | text        | خطا؛ nullable                   |
| `processed`, `skipped`, `failed`, `total` | integer     | شمارنده‌های پردازش؛ پیش‌فرض `0` |
| `created_at`, `updated_at`                | timestamptz | زمان ایجاد و به‌روزرسانی        |

محدودیت‌ها:

- نوع Job یکی از `FEATURES`، `INDICATORS`، `SIGNALS`، `STRATEGY`، `TSETMC_ADJUSTMENTS`، `PRICE_ADJUSTMENTS_APPLY` یا `CODAL_NOTICES` است.
- وضعیت یکی از `CREATED`، `RUNNING`، `STOP_REQUESTED`، `COMPLETED`، `FAILED` یا `STOPPED` است.
- شمارنده‌های `processed`، `skipped`، `failed` و `total` نباید منفی باشند.

ایندکس‌ها:

- `(created_at)`
- `(status)`
- `(job_type, status)`

ایندکس یکتای جزئی `uq_processing_jobs_active_target` روی `(job_type, COALESCE(target_id, 0))` برای وضعیت‌های `CREATED`، `RUNNING` و `STOP_REQUESTED` تعریف شده است. در نتیجه، برای هر نوع Job و هدف، فقط یک ردیف فعال مطابق این تعریف قابل ثبت است. مقدار `NULL` در `target_id` نیز در این ایندکس به `0` تبدیل می‌شود.

### 5.10. `market.signal_processing_status`

ثبت وضعیت پردازش سیگنال برای هر نماد.

| ستون            | نوع         | توضیح                       |
| --------------- | ----------- | --------------------------- |
| `instrument_id` | bigint      | کلید اصلی و کلید خارجی      |
| `status`        | varchar     | وضعیت پردازش                |
| `completed_at`  | timestamptz | زمان تکمیل؛ پیش‌فرض `now()` |

محدودیت‌ها:

- `instrument_id` به `market.instruments(id)` با `ON DELETE CASCADE` متصل است.
- مقدار `status` فقط می‌تواند `COMPLETED` باشد.

این محدودیت نشان می‌دهد جدول فعلی وضعیت تکمیل را ثبت می‌کند و برای ذخیره وضعیت‌های عمومی مانند `RUNNING` یا `FAILED` طراحی نشده است.

### 5.11. `market.strategy_processing_status`

ثبت وضعیت پردازش هر استراتژی برای هر نماد.

| ستون            | نوع         | توضیح                       |
| --------------- | ----------- | --------------------------- |
| `strategy_id`   | bigint      | کلید خارجی استراتژی         |
| `instrument_id` | bigint      | کلید خارجی نماد             |
| `status`        | varchar     | وضعیت پردازش                |
| `completed_at`  | timestamptz | زمان تکمیل؛ پیش‌فرض `now()` |

محدودیت‌ها:

- کلید اصلی مرکب: `(strategy_id, instrument_id)`
- هر دو کلید خارجی با `ON DELETE CASCADE` تعریف شده‌اند.
- `status` فقط می‌تواند `COMPLETED` باشد.

### 5.12. `market.strategy_batch_control`

نگهداری کنترل توقف پردازش دسته‌ای هر استراتژی.

| ستون             | نوع         | توضیح                             |
| ---------------- | ----------- | --------------------------------- |
| `strategy_id`    | bigint      | کلید اصلی و کلید خارجی            |
| `stop_requested` | boolean     | درخواست توقف؛ پیش‌فرض `false`     |
| `updated_at`     | timestamptz | زمان به‌روزرسانی؛ پیش‌فرض `now()` |

`strategy_id` به `market.strategies(id)` با `ON DELETE CASCADE` متصل است.

### 5.13. `market.tsetmc_price_adjustments`

رویدادهای تعدیل قیمت دریافت‌شده از Endpoint `ClosingPrice/GetPriceAdjustList` را نگه می‌دارد.

| ستون | نوع | توضیح |
| --- | --- | --- |
| `id` | bigint | کلید اصلی |
| `instrument_id` | bigint | نماد داخلی |
| `event_date` | date | تاریخ رویداد TSETMC |
| `adjusted_close`, `unadjusted_close` | numeric | مقادیر `pClosing` و `pClosingNotAdjusted`؛ nullable |
| `corporate_type_code` | text | کد رویداد؛ nullable |
| `source_record_id` | bigint | پاسخ خام در `raw.source_records`؛ nullable |
| `raw_payload` | jsonb | رکورد خام رویداد |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی |

`instrument_id` و `source_record_id` کلید خارجی‌اند. کلید یکتا `(instrument_id, event_date, adjusted_close, unadjusted_close)` با `NULLS NOT DISTINCT` تعریف شده است؛ بنابراین مقادیر `NULL` نیز در تشخیص رویداد تکراری یکسان محسوب می‌شوند. ایندکس جست‌وجو `(instrument_id, event_date)` است. در محیط‌های موجود، تغییر از طریق `infrastructure/migrations/20261019_adjustment_event_idempotency.sql` اعمال می‌شود.

### 5.14. `market.instrument_share_changes`

تغییر تعداد سهام دریافت‌شده از Endpoint `Instrument/GetInstrumentShareChange` را نگه می‌دارد.

| ستون | نوع | توضیح |
| --- | --- | --- |
| `id` | bigint | کلید اصلی |
| `instrument_id` | bigint | نماد داخلی |
| `event_date` | date | تاریخ رویداد TSETMC |
| `number_of_shares_old`, `number_of_shares_new` | numeric | تعداد سهام پیش و پس از رویداد؛ nullable |
| `source_record_id` | bigint | پاسخ خام در `raw.source_records`؛ nullable |
| `raw_payload` | jsonb | رکورد خام رویداد |
| `created_at`, `updated_at` | timestamptz | زمان ایجاد و به‌روزرسانی |

`instrument_id` و `source_record_id` کلید خارجی‌اند. کلید یکتا `(instrument_id, event_date, number_of_shares_old, number_of_shares_new)` با `NULLS NOT DISTINCT` تعریف شده است؛ بنابراین مقادیر `NULL` نیز در تشخیص رویداد تکراری یکسان محسوب می‌شوند. ایندکس جست‌وجو `(instrument_id, event_date)` است. در محیط‌های موجود، تغییر از طریق `infrastructure/migrations/20261019_adjustment_event_idempotency.sql` اعمال می‌شود.

### 5.15. `market.instrument_adjustment_sync_status`

آخرین نتیجهٔ دریافت رویدادهای تعدیل هر نماد TSETMC را نگه می‌دارد تا UI بتواند نمادهای بررسی‌نشده، دارای تعدیل، بدون تعدیل و دارای خطای آخرین دریافت را از هم تشخیص دهد.

| ستون | نوع | توضیح |
| --- | --- | --- |
| `instrument_id` | bigint | کلید اصلی و کلید خارجی به `market.instruments` |
| `status` | text | نتیجهٔ آخرین تلاش: `SUCCESS` یا `ERROR` |
| `last_attempt_at` | timestamptz | زمان آخرین تلاش |
| `last_success_at` | timestamptz | آخرین دریافت کامل موفق؛ nullable |
| `last_error` | text | خطاهای Endpointها یا ذخیره‌سازی در آخرین تلاش؛ nullable |
| `updated_at` | timestamptz | زمان به‌روزرسانی |

وضعیت نمایشی از این جدول و تعداد رویدادهای تعدیل محاسبه می‌شود. خطای آخرین تلاش بر وجود رویدادهای قدیمی اولویت دارد؛ `last_success_at` برای تشخیص سابقهٔ موفقیت حفظ می‌شود. جدول با Migration `infrastructure/migrations/20261019_adjustment_sync_status.sql` ایجاد می‌شود.

### 5.16. `market.daily_adjusted_prices`

سری تاریخی مشتق‌شده از `daily_prices` و رویدادهای قیمت TSETMC را نگه می‌دارد. دادهٔ خام در `daily_prices` بازنویسی نمی‌شود.

| ستون | نوع | توضیح |
| --- | --- | --- |
| `instrument_id`, `trading_date` | bigint, date | کلید اصلی مرکب نماد و روز |
| `adjustment_factor` | numeric | حاصل‌ضرب ضریب رویدادهای مؤثر بر روز؛ مثبت |
| `open_price`, `high_price`, `low_price`, `close_price`, `last_price` | numeric | قیمت‌های همان روز ضرب‌در ضریب |
| `previous_close` | numeric | قیمت پایانی قبلی با رویداد همان روز نیز لحاظ‌شده |
| `updated_at` | timestamptz | زمان آخرین بازسازی |

بازسازی نماد، ردیف‌های مشتق‌شدهٔ همان نماد را در تراکنش جایگزین می‌کند. اجرای مجدد دادهٔ تکراری نمی‌سازد.

### 5.17. `market.price_adjustment_applications`

آخرین نتیجهٔ بازسازی سری تعدیل‌شده برای هر نماد را نگه می‌دارد: وضعیت `SUCCESS`, `WARNING`, `ERROR`, `NO_DATA` یا `NO_ADJUSTMENTS`، شمار ردیف/رویداد/هشدار، جزئیات `issues` به‌شکل JSON و زمان اجرا. هشدارهای زنجیرهٔ نامعتبر، قیمت صفر/خالی یا نبود تاریخچهٔ قبل از رویداد شامل تاریخ، مقادیر رویداد، آخرین قیمت پیش از رویداد و قیمت همان روز هستند.

### 5.18. `market.backtest_runs`

اجرای بک‌تست، پارامترها، وضعیت و خلاصهٔ نتیجه را نگه می‌دارد.

| ستون | نوع | توضیح |
| --- | --- | --- |
| `id` | bigint | کلید اصلی |
| `strategy_id` | bigint | استراتژی اجراشده |
| `initial_capital` | numeric | سرمایهٔ آغازین |
| `commission_rate` | numeric | نرخ کارمزد |
| `position_size_percent` | numeric | درصد سرمایهٔ تخصیص‌یافته به هر موقعیت |
| `start_date`, `end_date` | date | بازهٔ اجرا؛ nullable |
| `status` | varchar | `PENDING`، `RUNNING`، `COMPLETED` یا `FAILED` |
| `initial_instrument_id` | bigint | نماد اجرای تک‌نمادی؛ nullable |
| `initial_instrument_scope` | varchar | `SINGLE` یا `ALL` |
| `final_capital`, `total_return_percent`, `max_drawdown_percent` | numeric | خلاصهٔ خروجی؛ nullable تا پیش از تکمیل |
| `total_trades`, `winning_trades`, `losing_trades` | integer | شمار معاملات و نتایج |
| `error_message` | text | شرح خطا؛ nullable |
| `created_at`, `started_at`, `completed_at` | timestamptz | زمان‌های اجرای بک‌تست |

استراتژی و نماد اولیه کلید خارجی‌اند. قیود، سرمایهٔ آغازین مثبت، کارمزد در بازهٔ `[0, 1)`، اندازه موقعیت در `(0, 100]`، ترتیب تاریخ‌ها و سازگاری Scope با نماد را کنترل می‌کنند. ایندکس اضافی `(strategy_id, created_at DESC)` است.

### 5.19. `market.backtest_trades`

معاملات شبیه‌سازی‌شدهٔ هر اجرای بک‌تست را نگه می‌دارد.

| ستون | نوع | توضیح |
| --- | --- | --- |
| `id` | bigint | کلید اصلی |
| `backtest_run_id` | bigint | اجرای والد بک‌تست |
| `instrument_id` | bigint | نماد معامله |
| `entry_signal_date`, `entry_date` | date | تاریخ سیگنال و ورود |
| `entry_price`, `quantity`, `entry_value`, `entry_commission` | numeric / bigint | جزئیات ورود و هزینه |
| `exit_signal_date`, `exit_date` | date | تاریخ سیگنال و خروج؛ nullable برای معامله باز |
| `exit_price`, `exit_value`, `exit_commission` | numeric | جزئیات خروج؛ nullable برای معامله باز |
| `gross_pnl`, `net_pnl`, `return_percent` | numeric | نتیجه معامله |
| `status` | varchar | `OPEN` یا `CLOSED` |
| `created_at` | timestamptz | زمان ثبت |

حذف اجرای والد، معاملاتش را نیز حذف می‌کند (`ON DELETE CASCADE`). قیود مثبت‌بودن قیمت ورود و تعداد، و سازگاری وضعیت معامله با وجود تاریخ/قیمت خروج را کنترل می‌کنند. ایندکس‌ها `(backtest_run_id, instrument_id, entry_date)` و ایندکس جزئی معاملات باز روی `(backtest_run_id, instrument_id)` هستند.

## 6. Viewها

### 6.1. `market.instrument_latest_data`

آخرین تاریخ موجود برای هر نماد را از `market.daily_prices` استخراج می‌کند.

```sql
SELECT
    instrument_id,
    MAX(trading_date) AS last_available_date
FROM market.daily_prices
GROUP BY instrument_id;
```

هر ردیف مربوط به یک `instrument_id` است. این View فقط آخرین تاریخ موجود را نشان می‌دهد و درباره کامل‌بودن تاریخچه یا کیفیت قیمت‌ها قضاوت نمی‌کند.

### 6.2. `market.latest_market_data`

آخرین تاریخ معاملاتی موجود در کل جدول قیمت‌ها را برمی‌گرداند.

```sql
SELECT MAX(trading_date) AS last_available_date
FROM market.daily_prices;
```

این View یک ردیف برمی‌گرداند. اگر جدول قیمت‌ها خالی باشد، مقدار `last_available_date` برابر `NULL` خواهد بود.

## 7. اصول روابط و حذف داده

روابط خارجی موجود در دیتابیس، رفتار حذف یکسانی ندارند:

- برخی روابط، مانند ارتباط ویژگی‌ها، اندیکاتورها، سیگنال‌ها و نتایج استراتژی با نماد، از `ON DELETE CASCADE` استفاده می‌کنند.
- حذف یک استراتژی، قواعد و نتایج روزانه وابسته و وضعیت پردازش آن را از طریق روابط دارای Cascade حذف می‌کند.
- حذف یک اجرای دریافت، آیتم‌های آن اجرا را حذف می‌کند.
- روابط `daily_prices` با `instruments` و `source_records`، و روابط `raw.import_run_items` و `raw.source_records` با `instruments`، در تعریف فعلی Cascade ندارند.

بنابراین حذف نماد یا رکورد منبع ممکن است به دلیل وجود رکوردهای وابسته رد شود. پیش از افزودن یا تغییر رفتار حذف، اثر آن بر تاریخچه بازار و قابلیت ردیابی داده‌ها باید بررسی شود.

## 8. قواعد یکتایی و ایندکس‌ها

مهم‌ترین قواعد یکتایی فعلی:

| جدول                            | کلید یکتا                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| `market.instruments`            | `(source, source_id)`                                                                      |
| `market.daily_prices`           | `(instrument_id, trading_date)`                                                            |
| `market.daily_features`         | `(instrument_id, trading_date)`                                                            |
| `market.daily_indicators`       | `(instrument_id, trading_date)`                                                            |
| `market.daily_signals`          | `(instrument_id, trading_date, signal_code)`                                               |
| `market.daily_strategy_results` | `(strategy_id, instrument_id, trading_date)`                                               |
| `market.tsetmc_price_adjustments` | `(instrument_id, event_date, adjusted_close, unadjusted_close)` |
| `market.instrument_share_changes` | `(instrument_id, event_date, number_of_shares_old, number_of_shares_new)` |
| `market.daily_adjusted_prices` | `(instrument_id, trading_date)` |
| `market.price_adjustment_applications` | `instrument_id` |
| `market.backtest_runs` | کلید اصلی `id`؛ اجرای بک‌تست کلید یکتای کسب‌وکاری دیگری ندارد |
| `market.backtest_trades` | کلید اصلی `id`؛ قید یکتایی جداگانه‌ای برای معامله مشاهده نشد |
| `market.strategies`             | `code`                                                                                     |
| `market.strategy_rules`         | کلید اصلی `id`؛ محدودیت یکتایی جداگانه‌ای برای ترکیب قواعد در ساختار مشاهده‌شده وجود ندارد |
| `raw.import_run_items`          | `(import_run_id, instrument_id)`                                                           |
| `raw.source_records`            | `(source, endpoint, source_id, payload_hash)`                                              |
| `market.processing_jobs`        | یکتایی جزئی برای نوع و هدف Jobهای فعال                                                     |

ایندکس‌های تاریخ و ترکیب نماد/تاریخ در جداول قیمت، ویژگی، اندیکاتور و سیگنال، از الگوی رایج خواندن تاریخچه یک نماد و بازیابی داده‌های یک بازه زمانی پشتیبانی می‌کنند.

وجود هم‌زمان ایندکس معمولی و ایندکس یکتا روی یک ترکیب ستون، مانند `(instrument_id, trading_date)`، در چند جدول مشاهده شده است. پیش از حذف هرکدام باید برنامه‌های اجرایی Queryها، نیازهای عملیاتی و اثر آن بر درج و به‌روزرسانی بررسی شود؛ این مستند به‌تنهایی مبنای حذف ایندکس نیست.

## 9. ملاحظات طراحی و محدودیت‌های فعلی

1. **شناسه داخلی نماد:** کلید روابط جداول بازار `market.instruments.id` است. ستون `market.instruments.instrument_id` یک ستون جداگانه است و نباید بدون بررسی منطق برنامه جایگزین کلید داخلی شود.
2. **قیمت تعدیل‌شده:** `market.daily_prices` دادهٔ ورودی را نگه می‌دارد؛ سری مشتق‌شدهٔ تعدیل‌شده در `market.daily_adjusted_prices` است. مصرف‌کننده باید آگاهانه سری موردنظر را انتخاب کند.
3. **قابلیت ردیابی منبع:** `daily_prices.source_record_id` می‌تواند یک ردیف قیمت را به رکورد منبع متصل کند، اما nullable است؛ بنابراین اتصال به رکورد خام برای همه ردیف‌ها تضمین نشده است.
4. **بک‌تست:** جداول `backtest_runs` و `backtest_trades` اجرای شبیه‌سازی و معاملات آن را نگه می‌دارند. `daily_strategy_results` همچنان خروجی روزانهٔ Entry/Exit است و با معاملات بک‌تست یکی نیست. ساختار فعلی منحنی سرمایهٔ روزانه را به‌صورت جدول مستقل نشان نمی‌دهد.
5. **وضعیت پردازش:** وضعیت‌های `signal_processing_status` و `strategy_processing_status` طبق Constraint فعلی فقط `COMPLETED` را می‌پذیرند.
6. **معنای داده‌ها:** نوع ستون‌ها به‌تنهایی معنای دقیق مقادیر، واحدها، نحوه تعدیل یا قواعد محاسبه را تعیین نمی‌کند؛ این موارد باید در مستندات داده و منطق پردازش ثبت شوند.
7. **وضعیت فعلی در برابر طراحی آینده:** این سند ساختار مشاهده‌شده را توصیف می‌کند. جدول یا قابلیتی که در آینده برنامه‌ریزی می‌شود نباید تا زمان پیاده‌سازی و تأیید در دیتابیس، بخشی از ساختار موجود فرض شود.

## 10. نحوه نگهداری این مستند

هنگام تغییر Schema، ستون‌ها، روابط خارجی، Constraintها، Viewها یا ایندکس‌ها، این سند باید هم‌زمان با تغییر کد و دیتابیس بازبینی شود.

برای هر تغییر دیتابیس:

- تعریف واقعی جدول یا Constraint را بررسی کن؛ صرفاً به نام‌گذاری یا فرض‌های قبلی اکتفا نکن.
- تغییرات را با Migration یا روش مدیریت Schema موجود در پروژه هماهنگ کن.
- اثر تغییر بر داده‌های تاریخی، پردازش‌های پس‌زمینه و Queryهای فعلی را بررسی کن.
- اگر معنای داده یا رفتار کسب‌وکار تغییر کرده، مستند تخصصی مرتبط را نیز به‌روزرسانی کن.
