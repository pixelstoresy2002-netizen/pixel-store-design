# مراجعة أمن اعتماديات Customer

إعادة التحقق في 2026-12-24: أعاد `npm audit --json` و`npm audit --omit=dev --json` صفر نتائج لكل منهما. لم تُجر تحديثات إضافية في هذه الجولة.

التاريخ 2026-12-24. نُفذ `npm audit --json` و`npm audit --omit=dev --json` قبل المعالجة وبعدها. قبلها: 9 حزم متأثرة (1 حرجة و1 عالية و7 متوسطة)، وجميعها في شجرة التطوير؛ تقرير الإنتاج صفر. بعد تحديث الاعتماديات غير المباشرة ضمن نطاقاتها: كلا التقريرين صفر ثغرات معروفة. النتيجة مرتبطة بقاعدة بيانات npm وقت الفحص وليست ضمانًا لخلو التطبيق من العيوب.

| الحزمة قبل ← بعد | الخطورة والإعلان | مسار الاعتماد والانطباق |
| --- | --- | --- |
| `cross-spawn` 7.0.6 ← 7.1.2 | حرجة: [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)، عالية: [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) و[GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f)؛ أول إصدار خارج النطاقات الثلاثة 7.1.1 | غير مباشر: `eslint → cross-spawn`، تطوير فقط. الخطر يتعلق بتشغيل أوامر Windows ومدخلاتها في أدوات التطوير؛ لم يُثبت مسار قابل للاستغلال من زائر المتجر. |
| `zod` 4.4.3 ← 4.6.7 | عالية: [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)، المعالجة من 4.6.6 | غير مباشر: `eslint-config-next → eslint-plugin-react-hooks → zod` وأيضًا `zod-validation-error → zod`؛ تطوير فقط. خطر استنزاف الذاكرة يتطلب معالجة مجموعات كبيرة وفق شروط الإعلان، ولم يُثبت مسار إنتاجي. |
| `minimatch` 10.2.6 ← 11.0.22 | متوسطة: [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) و[GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)، والإصدار المستخدم بعد المعالجة خارج النطاقين | غير مباشر: `eslint-config-next → typescript-eslint → @typescript-eslint/typescript-estree → minimatch`؛ تطوير فقط. يتطلب الخطر أنماط glob أو مدخلات في أدوات الفحص؛ لا دليل على تشغيله في طلبات المتجر. |
| `typescript-eslint` 8.72.1 ← 8.77.0 | متوسطة مشتقة من إعلاني `minimatch` أعلاه | غير مباشر من `eslint-config-next`؛ تطوير فقط. |
| `@typescript-eslint/eslint-plugin` 8.72.1 ← 8.77.0 | متوسطة مشتقة من `typescript-estree` و`minimatch` | غير مباشر من `typescript-eslint`؛ تطوير فقط. |
| `@typescript-eslint/parser` 8.72.1 ← 8.77.0 | متوسطة مشتقة من `typescript-estree` و`minimatch` | غير مباشر من `typescript-eslint`؛ تطوير فقط. |
| `@typescript-eslint/type-utils` 8.72.1 ← 8.77.0 | متوسطة مشتقة من `typescript-estree` و`minimatch` | غير مباشر من `typescript-eslint → eslint-plugin`؛ تطوير فقط. |
| `@typescript-eslint/typescript-estree` 8.72.1 ← 8.77.0 | متوسطة مشتقة من إعلاني `minimatch` | غير مباشر من `typescript-eslint` و`parser` و`utils`؛ تطوير فقط. |
| `@typescript-eslint/utils` 8.72.1 ← 8.77.0 | متوسطة مشتقة من `typescript-estree` و`minimatch` | غير مباشر من `typescript-eslint` و`eslint-plugin`؛ تطوير فقط. |

كل الإصدارات المتأثرة المذكورة كانت موجودة في `HEAD:package-lock.json` قبل تثبيت Playwright؛ لم يُظهر التدقيق الحالي أن Playwright هو مصدرها. استُخدم `npm update cross-spawn zod typescript-eslint minimatch --save=false` دون `--force` أو overrides. انتقلت `minimatch` غير المباشرة من الجيل 10 إلى 11 نتيجة اختيار الاعتماد الأعلى المتوافق؛ هذا تغيير يستحق الانتباه في بيئات Node الأخرى رغم نجاح lint والاختبارات والبناء محليًا. لم تُرفع نسخة Next أو ESLint المباشرة. إعادة إنتاج البيئة تتطلب الالتزام بالـlockfile وإصدار Node المتوافق.

نجحت TypeScript وESLint و53/53 اختبارًا وbuild و`git diff --check`. لا توجد ثغرة متبقية في تقريري npm؛ لم يُنفذ تحليل أمني شامل أو اختبار اختراق. فحص إنتاج npm لا يثبت عدم وجود مخاطر في خدمة API أو إعداد النشر.
