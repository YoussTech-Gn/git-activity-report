# git-activity-report

أمر واحد يحوّل سجل Git إلى صفحة HTML واحدة يفهمها غير المبرمج.
One command turns a Git history into a single offline HTML page.

![مثال على التقرير / Sample report](docs/sample.png)

الصورة من بيانات تجريبية. / The screenshot uses made-up demo data.

## التشغيل / Usage

يحتاج Node.js 22 أو أحدث، وGit. لا توجد مكتبات للتثبيت.
Needs Node.js 22+ and Git. No dependencies.

```sh
node cli.js path/to/project
```

يُحفظ التقرير في `git-report.html` داخل المجلد الحالي، ويُفتح في أي متصفح دون إنترنت.

| الخيار / Option | المعنى / Meaning |
|---|---|
| `-o FILE`, `--out FILE` | اسم ملف التقرير / output file |
| `--since 2026-01-01` | التغييرات المكتوبة منذ هذا التاريخ / only commits written since |
| `--lang ar\|en` | لغة التقرير (الافتراضي `ar`) / report language |
| `--hide-names` | استبدال أسماء المساهمين بأرقام / number the contributors |

## ما الذي يُحسب / What is counted

- الفرع الحالي فقط، دون commits الدمج. / Current branch only, merge commits excluded.
- تاريخ كتابة التغيير وساعته بتوقيت كاتبه. / Author date and the author's local hour.
- الملف الذي أُعيدت تسميته يبقى ملفاً واحداً. / A renamed file stays one file.
- الملفات الثنائية تُحسب ضمن الملفات، لا ضمن الأسطر. / Binary files count as files, not lines.
- لدمج اسمين للشخص نفسه استخدم [`.mailmap`](https://git-scm.com/docs/gitmailmap). / Merge duplicate names with `.mailmap`.

## الخصوصية / Privacy

لا يُرسل شيء إلى أي خادم، ولا يعرض التقرير البريد الإلكتروني ولا رسائل commits.
لكنه يعرض أسماء الملفات، و`--hide-names` لا يخفي الأسماء الواردة فيها، فراجعه قبل مشاركته.

Nothing leaves your machine. Emails and commit messages are not shown. File paths are, so review before sharing.

## الاختبارات / Tests

```sh
npm test
```
