# منصة المنيو الإلكتروني — Cloudflare Pages

موقع منيو للمطاعم والكافيهات: واجهة زبائن (عربي/إنجليزي) + لوحة تحكم للمدير + طلبات عبر QR والواتساب.
**البنية:** ملفات ثابتة (`public/`) + Pages Functions (`functions/api`) + قاعدة **D1** + تخزين صور **R2**.
**لا توجد خطوة بناء (Build).**

| الإعداد في Cloudflare | القيمة |
|---|---|
| Framework preset | None |
| Build command | *(اتركه فارغاً)* |
| Build output directory | `public` |
| Root directory | `/` |

## 1) رفع المشروع إلى مستودع GitHub خاص
أنشئ مستودعاً **Private** فارغاً على GitHub ثم نفّذ داخل مجلد المشروع:
```bash
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<USER>/<REPO>.git
git push -u origin main
```
ملفات `.dev.vars` و`node_modules` مستثناة في `.gitignore`، ولا توجد أي أسرار في الكود.

## 2) إنشاء قاعدة البيانات والتخزين (مرة واحدة)
```bash
npm install
npx wrangler login
npx wrangler d1 create menu-db          # انسخ database_id الظاهر
npx wrangler r2 bucket create menu-images
```
ضع `database_id` في `wrangler.toml` (ليس سراً) ثم:
```bash
npm run db:init:remote                   # ينشئ الجداول
git commit -am "Set D1 id" && git push
```

## 3) الربط مع Cloudflare Pages
1. Cloudflare Dashboard ← Workers & Pages ← Create ← Pages ← Connect to Git، واختر المستودع.
2. أدخل الإعدادات من الجدول أعلاه ثم Save and Deploy.
3. من Settings ← Variables and Secrets (بيئة Production) أضف **كأسرار (Secret)**:
   - `ADMIN_PASSWORD`: كلمة مرور طويلة للمدير.
   - `SESSION_SECRET`: نص عشوائي طويل (64 حرفاً فأكثر)، ولتوليده: `openssl rand -hex 32`.
4. من Settings ← Bindings تأكد من وجود: D1 باسم `DB` ← `menu-db`، وR2 باسم `IMAGES` ← `menu-images`.
5. أعد النشر (Retry deployment) بعد إضافة الأسرار.

## 4) الدومين الخاص
Pages ← مشروعك ← Custom domains ← Set up a domain. شهادة SSL مجانية وتلقائية.
يمكنك تغيير الدومين لاحقاً بنفس الطريقة بدون تعديل الكود.

## 5) الاستخدام
- موقع الزبائن: `https://دومينك/`
- لوحة التحكم: `https://دومينك/admin.html` (غير ظاهرة لمحركات البحث، ومحمية بكلمة المرور).
- أول ما تدخل: **الإعدادات** ← اسم المطعم + رقم واتساب بالصيغة الدولية (مثل `9665xxxxxxxx`).
- **الأقسام** ثم **الأصناف**: الأحجام والإضافات بصيغة `الاسم:السعر` مفصولة بفاصلة، مثل `صغير:0,كبير:5`.
- **QR**: حدّد عدد الطاولات ← حفظ ← طباعة. كل رمز يفتح المنيو مع رقم الطاولة.
- **الطلبات**: تتحدث تلقائياً كل 15 ثانية، وتغيّر الحالة من القائمة بجانب كل طلب.

## 6) التحديث مستقبلاً
أي تعديل على الكود: `git add . && git commit -m "..." && git push` ← يُنشر تلقائياً.
تعديل المحتوى (أصناف/أسعار/صور/عروض) يتم من لوحة التحكم مباشرة بدون أي نشر.

## 7) التشغيل والاختبار محلياً
```bash
npm test                                 # اختبارات الخلفية (لا تحتاج شبكة)
cp .dev.vars.example .dev.vars           # عدّل القيم
npm run db:init:local && npm run dev     # http://localhost:8788
```

## الأمان
- كلمة المرور والمفاتيح أسرار في Cloudflare فقط، وجلسة المدير كوكي `HttpOnly + Secure + SameSite=Strict` موقّعة.
- حد 5 محاولات دخول فاشلة لكل IP خلال 10 دقائق.
- أسعار الطلب تُحسب في الخادم من قاعدة البيانات (لا يُوثق بالسعر القادم من المتصفح).
- الأصناف المخفية والعروض المنتهية لا يمكن طلبها. رفع الصور محصور بصيغ الصور وحجم أقصى 5MB.
- **النسخ الاحتياطي:** `npx wrangler d1 export menu-db --remote --output=backup.sql` (يُنصح بجدولته). كما أن D1 توفر Time Travel لاستعادة ما يصل إلى 30 يوماً.

## حدود معروفة
- الخطوط وCDN لرمز QR تُحمّل من Google Fonts وcdnjs (مسموحة في `_headers`).
- حسابات المديرين المتعددين أو منصة متعددة المطاعم غير مضمّنة بعد (كلمة مرور واحدة).
