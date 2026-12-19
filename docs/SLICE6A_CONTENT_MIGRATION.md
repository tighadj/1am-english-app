# Slice 6A — Content Migration

## Scope and source

Migrated the three sequence content sets from the legacy `curriculum` object in `index.html` into JSON resources and activities. The legacy file remains unchanged. Application functions, DOM rendering, localStorage state, and executable expressions were not migrated as content.

Files created:

- `data/courses/english/1am/course.json`
- `data/courses/english/1am/sequences/sequence-1.json`
- `data/courses/english/1am/sequences/sequence-2.json`
- `data/courses/english/1am/sequences/sequence-3.json`
- `tests/content-migration-6a.test.js`

## Migration structure

Each sequence contains five separated resources: vocabulary, grammar, pronunciation, the Exam Mode reading passage, and writing prompt/guide data. Activities preserve source vocabulary, grammar questions, pronunciation choices, reading questions and answer keys, model speaking sentence, writing prompt and self-assessment statements.

The legacy correct/incorrect response strings are retained where the source provides them. No hints, explanations, or feedback examples were invented; those fields remain absent when not supplied by the old source.

## Stage distribution caveat

The legacy source groups content by interface tabs (vocabulary, grammar, pronunciation, writing, exam, self-assessment). It does **not** explicitly map those items to the nine learning stages. The stage placement in these JSON files is therefore a technical/content organization only. It is **not** asserted to be an official pedagogical sequence or a ministry-prescribed mapping.

## Resource and activity statistics

| Sequence | Resources | Activities |
|---|---:|---:|
| sequence-1 | 5 | 16 |
| sequence-2 | 5 | 16 |
| sequence-3 | 5 | 16 |

### Activities by stage

| Stage | Sequence 1 | Sequence 2 | Sequence 3 |
|---|---:|---:|---:|
| `get-ready` | 1 | 1 | 1 |
| `listen-interact` | 1 | 1 | 1 |
| `listen-consider` | 2 | 2 | 2 |
| `read-interpret` | 4 | 4 | 4 |
| `read-consider` | 3 | 3 | 3 |
| `write-together` | 1 | 1 | 1 |
| `write-alone` | 1 | 1 | 1 |
| `check-progress` | 3 | 3 | 3 |
| `remediation` | 0 | 0 | 0 |

Each sequence contains five resources: one vocabulary, one grammar, one pronunciation, one text, and one language-function/writing-guide resource.

## النواقص والملاحظات التربوية

1. **لا يوجد توزيع مرحلي رسمي في المصدر:** التطبيق القديم يعرض المحتوى حسب علامات تبويب، ولا يربط عناصره صراحة بالمراحل التسع. التوزيع الحالي تنظيمي وتقني فقط.
2. **مرحلة المعالجة فارغة:** لا توجد أنشطة معالجة أو محتويات علاجية متمايزة صريحة في بيانات التسلسلات القديمة؛ أُبقيت المرحلة المطلوبة دون أنشطة.
3. **محتوى الاستماع محدود:** المصدر يقدم جملة نموذجية واحدة لتحدي النطق/التحدث، ولا يقدم حوار استماع أو نصاً صوتياً أو أسئلة فهم مسموع. لم تُنشأ موارد صوتية غير موجودة.
4. **تفاصيل التغذية الراجعة محدودة:** توجد رسائل عامة للصواب والخطأ في الواجهة، ولا توجد تلميحات أو تفسيرات أو أمثلة تغذية راجعة خاصة بكل سؤال؛ لذلك لم تُخترع.
5. **منطق مسودة الكتابة:** إنشاء المسودة يتم بدوال JavaScript. حُفظ قالب النص وخاناته كبيانات وصفية، ولم تُنقل الدوال التنفيذية.
6. **نصوص القراءة وأسئلة الاختبار:** نُقلت النصوص والأسئلة والخيارات ومؤشرات الإجابات من وضع الاختبار في المصدر القديم دون إضافة نصوص جديدة.
7. **مخطط course.json:** المخطط المعتمد يعرّف بنية sequence ولا يتضمن تعريفاً لكائن course. لذلك ملف `course.json` بيان وصفي خفيف، ولا يُدّعى أنه متحقق بواسطة مخطط التسلسل.

## Validation

The new test suite uses the existing `validateSequenceSchema` and `validateCrossReferences` functions. It checks all three sequence documents, exact nine-stage order, resource references, unique IDs, content-category coverage, and course manifest ordering. GitHub Actions provides the execution result for the commit.


## Validation correction

The initial CI run exposed a serialization issue: activity `skills` values were strings rather than arrays. All three sequence files now store each skill as a schema-compliant array. The original grammar headings from the legacy interface are also retained in each grammar resource title.
