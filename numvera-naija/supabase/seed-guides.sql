-- Moves the 6 hard-coded guides into the database as "guide" posts.
-- Run AFTER schema.sql and BEFORE deploying the code that redirects /guides/* to /blog/*.
-- Safe to run twice. The PAYE guide is rewritten for the 2026 Nigeria Tax Act rules.

insert into public.posts
  (slug, title, excerpt, short_answer, body, category_id, tags, post_type, status, published_at,
   meta_description, focus_keyword, faq, related_tools)
values
(
  'how-to-calculate-cgpa', $q$How to calculate CGPA in Nigeria$q$, $q$Step-by-step CGPA calculation on the 5-point scale, with a worked example and class of degree.$q$, $q$Your CGPA is your total quality points divided by your total credit units. Multiply each course's credit units by its grade point (A is 5 down to F as 0 on the common 5-point scale), add the results, then divide by total units attempted. Check your handbook for your school's scale.$q$,
  $body$Most Nigerian universities use a 5-point grading system. Your CGPA is the average of your quality points, weighted by course units.

## What grade points are used on the 5-point scale?

The common mapping is below. Some schools use a 4-point or 7-point scale, so always check your handbook.

| Grade | Grade point |
| --- | --- |
| A | 5 |
| B | 4 |
| C | 3 |
| D | 2 |
| E | 1 |
| F | 0 |

## How do you work out quality points for a course?

Multiply the course's credit units by the grade point. A 3-unit course with grade B (4 points) gives 12 quality points.

## How do you calculate CGPA?

Add up the quality points for every course, then divide by the total credit units attempted. Include failed courses unless your school has a specific repeat rule.

**Worked example**

| Course | Units | Grade | Quality points |
| --- | --- | --- | --- |
| MTH 101 | 3 | B (4) | 12 |
| PHY 101 | 4 | A (5) | 20 |
| ENG 101 | 2 | C (3) | 6 |
| **Total** | **9** | | **38** |

CGPA = 38 ÷ 9 = 4.22, which falls in Second Class Upper on the typical 5-point scale.

## What is the class of degree for each CGPA?

These are the typical ranges on a 5-point scale. Confirm the exact cut-offs with your school.

| Class of degree | CGPA range |
| --- | --- |
| First Class | 4.50 to 5.00 |
| Second Class Upper | 3.50 to 4.49 |
| Second Class Lower | 2.40 to 3.49 |
| Third Class | 1.50 to 2.39 |
| Pass | 1.00 to 1.49 |

Use the [CGPA calculator](/tools/cgpa-calculator) to add your courses quickly and see what average you need next semester to reach a target.
$body$,
  (select id from public.categories where slug = 'student-life'),
  array[$q$cgpa$q$,$q$grade point$q$,$q$class of degree$q$], 'guide', 'published', '2026-09-10T08:00:00+01:00',
  $q$Step-by-step CGPA calculation for Nigerian universities using the 5-point scale, with a worked example and class of degree.$q$, $q$how to calculate cgpa in nigeria$q$, $faq$[{"q": "Do failed courses count in my CGPA?", "a": "Yes, in most schools. Include the units of failed courses in the total units attempted unless your school has a specific rule for repeated courses."}, {"q": "Do all Nigerian universities use a 5-point scale?", "a": "Most do, using A to F with points from 5 to 0. Some schools use a 4-point or 7-point scale, so check your student handbook."}, {"q": "What CGPA is a First Class?", "a": "On the typical 5-point scale, First Class is 4.50 to 5.00. Confirm the exact range with your school."}]$faq$::jsonb, array['cgpa-calculator']
),
(
  'jamb-aggregate-explained', $q$How JAMB aggregate is calculated$q$, $q$The 50:50 and 40:60 formulas Nigerian universities use to combine UTME and Post-UTME.$q$, $q$Most schools rank candidates with an aggregate out of 100. The common 50:50 formula is (UTME ÷ 8) + (Post-UTME ÷ 2). For example, UTME 280 gives 35 and Post-UTME 70 gives 35, so the aggregate is 70. Some schools weight Post-UTME higher, so check your school's current prospectus.$q$,
  $body$Your raw UTME score is only part of admission. Most schools combine JAMB with Post-UTME (and sometimes O'Level) into an aggregate out of 100.

## What is the common 50:50 formula?

Aggregate = (UTME ÷ 8) + (Post-UTME ÷ 2).

Example: UTME 280 gives 35 points. A Post-UTME score of 70 gives 35 points. The aggregate is 70.

## What is the 40:60 style?

Some schools weight screening higher: UTME contributes up to 40 points and Post-UTME up to 60. As an illustration of that weighting, UTME 280 would be worth 28 points and a Post-UTME score of 70 out of 100 would be worth 42, giving 70. Schools convert scores in different ways, so always check the current prospectus for your course.

## Does O'Level count in the aggregate?

A minority of processes add graded O'Level points. Others only require minimum credits in the required subjects.

Use the [JAMB aggregate calculator](/tools/jamb-calculator) to compare these models quickly, or open your school's own page to see its cut-off guide.
$body$,
  (select id from public.categories where slug = 'jamb-admission'),
  array[$q$jamb$q$,$q$utme$q$,$q$post-utme$q$,$q$aggregate$q$], 'guide', 'published', '2026-09-10T08:00:00+01:00',
  $q$How UTME and Post-UTME scores combine into an aggregate out of 100: the 50:50 and 40:60 formulas, and when O'Level counts.$q$, $q$jamb aggregate calculation$q$, $faq$[{"q": "Is my aggregate the same as my UTME score?", "a": "No. The UTME score is one part of it. Most schools combine UTME with Post-UTME, and sometimes O'Level, into an aggregate out of 100."}, {"q": "Do all universities use the 50:50 formula?", "a": "No. 50:50 is common, but some schools weight Post-UTME at 60 and UTME at 40, so check the current prospectus for your course."}, {"q": "Does O'Level add points to the aggregate?", "a": "In a minority of admission processes, yes. Many schools only require minimum credits in the subjects your course needs."}]$faq$::jsonb, array['jamb-calculator','compare-universities','minimum-score-checker']
),
(
  'jamb-waec-syllabus', $q$JAMB and WAEC syllabus hub$q$, $q$Where to download official UTME and WASSCE syllabuses, plus a plain view of O'Level requirements.$q$, $q$Download official UTME syllabuses free from JAMB's IBASS E-Syllabus page, and check WAEC Nigeria for WASSCE syllabuses and announcements. For most university courses you need five credits including English and Mathematics, but rules vary by school, so confirm in the school brochure and on JAMB IBASS.$q$,
  $body$Official places to get UTME and WASSCE syllabuses, plus a plain-language view of O'Level requirements. We link to official portals and do not re-host exam board PDFs.

- **JAMB IBASS E-Syllabus (official):** [ibass.jamb.gov.ng/e-syllabus](https://ibass.jamb.gov.ng/e-syllabus). Download subject syllabuses from JAMB's Integrated Brochure and Syllabus System.
- **WAEC Nigeria (official):** [waecnigeria.org](https://www.waecnigeria.org/). Check announcements, registration and resources from the West African Examinations Council.

## Where do I download the JAMB UTME syllabus?

The syllabus lists topics, objectives and recommended texts for each UTME subject. Use of English is compulsory for every candidate. Download PDFs only from the official IBASS page:

1. Open the [IBASS E-Syllabus page](https://ibass.jamb.gov.ng/e-syllabus).
2. Search or select your subject.
3. Open the details and download the official PDF syllabus.

## What are the common UTME subjects?

| Subject | Typical pathway |
| --- | --- |
| Use of English | Compulsory for all UTME candidates |
| Mathematics | Core for sciences and many commercial courses |
| Biology | Science and medical |
| Chemistry | Science, medical and engineering |
| Physics | Science and engineering |
| Economics | Commercial and social science |
| Government | Arts and social science |
| Literature in English | Arts |
| Christian Religious Studies | Arts and education |
| Islamic Studies | Arts and education |
| Principles of Accounts | Commercial |
| Commerce | Commercial |
| Geography | Science and social science |
| Agricultural Science | Agriculture and science |
| Computer Studies | ICT and science |
| History | Arts |
| French, Hausa, Igbo, Yoruba, Arabic | Languages |
| Art and Music | Creative arts |
| Home Economics | Vocational and home science |

After you know your combination, estimate admission strength with the [JAMB aggregate calculator](/tools/jamb-calculator) and confirm your subjects with the [subject combination checker](/tools/subject-combination-checker).

## What do WAEC (WASSCE) syllabuses and requirements cover?

WAEC syllabuses define the topics and exam structure for each subject. Prefer materials published or linked by [WAEC Nigeria](https://www.waecnigeria.org/), because third-party PDF sites may be outdated.

**Core subjects almost always needed**

- **English Language:** compulsory for almost all tertiary admissions.
- **Mathematics (General or Core):** compulsory for most university courses.
- **Civic Education:** often required in school candidate packages.

**Examples by track**

- **Science:** Biology, Chemistry, Physics, Further Mathematics, Agricultural Science, Geography, Computer Studies or ICT.
- **Arts:** Literature-in-English, Government, History, CRS or IRS, Economics, Geography, Visual Art.
- **Commercial:** Economics, Commerce, Financial Accounting, Office Practice, Marketing, Business Management.

## What are the O'Level requirements for admission?

- **University (typical):** at least five credit passes in relevant subjects, including English Language and Mathematics where the course requires them, obtained at not more than two sittings. Policies vary by school and year.
- **Polytechnic or Monotechnic:** often five credits including English and Mathematics for many ND programmes. Check each institution's brochure.
- **College of Education:** credits in relevant teaching subjects plus English, and Mathematics for some programmes. Confirm current NCCE and college rules.
- **JAMB and O'Level together:** your UTME subject combination must match your course, and your O'Level credits must also meet the course requirements in JAMB IBASS or the school brochure.

Sum your best grades with the [WAEC and NECO points calculator](/tools/waec-calculator).

## What is a good study path?

1. Download your JAMB subject PDFs from IBASS and mark every topic.
2. Match your WAEC subjects to the course you want. English, Mathematics and three relevant credits is a common baseline.
3. Check your target school's cut-off and aggregate on our [university JAMB pages](/tools/jamb-calculator).
4. Revise with past questions only after the syllabus topics are covered.

Syllabuses and admission rules change. Always confirm topics and credit requirements on JAMB IBASS, WAEC Nigeria and your chosen institution's brochure.
$body$,
  (select id from public.categories where slug = 'jamb-admission'),
  array[$q$jamb$q$,$q$waec$q$,$q$syllabus$q$,$q$o'level$q$], 'guide', 'published', '2026-09-10T08:00:00+01:00',
  $q$Find official JAMB UTME syllabus PDFs via IBASS and WAEC WASSCE subject requirements. We link to official sources only.$q$, $q$jamb waec syllabus$q$, $faq$[{"q": "Where can I download the JAMB syllabus?", "a": "From JAMB's official IBASS E-Syllabus page at ibass.jamb.gov.ng/e-syllabus. Select your subject and download the official PDF."}, {"q": "Is Use of English compulsory in UTME?", "a": "Yes. Use of English is compulsory for every UTME candidate."}, {"q": "How many O'Level credits do I need for university?", "a": "Typically at least five credits in relevant subjects, including English Language and Mathematics where the course requires them, at not more than two sittings. Policies vary by school and year, so confirm in the school brochure."}]$faq$::jsonb, array['jamb-calculator','waec-calculator','subject-combination-checker']
),
(
  'nigerian-paye-explained', $q$How Nigerian PAYE tax works (2026 rules)$q$, $q$The 2026 PAYE bands, the end of CRA, rent relief and a worked take-home example.$q$, $q$From 1 January 2026, Nigerian PAYE charges 0% on the first ₦800,000 of yearly chargeable income, then 15%, 18%, 21%, 23% and 25% as income rises. The old CRA relief is gone. Pension, NHF and capped rent relief now reduce taxable income. Use the salary calculator for an estimate.$q$,
  $body$PAYE (Pay As You Earn) is how most employed people pay personal income tax. The rules changed on 1 January 2026 under the Nigeria Tax Act 2025, so older guides that mention CRA and a 7% starting rate are out of date.

## What changed on 1 January 2026?

- The first ₦800,000 of chargeable income each year is taxed at 0%.
- The Consolidated Relief Allowance (CRA) was removed.
- A rent relief replaced it: 20% of the annual rent you pay, capped at ₦500,000. You must be able to prove the rent.
- The top rate is now 25%.

## What are the 2026 PAYE bands?

Tax is charged in layers on your yearly chargeable income:

| Chargeable income (per year) | Rate |
| --- | --- |
| First ₦800,000 | 0% |
| Next ₦2,200,000 (up to ₦3 million) | 15% |
| Next ₦9,000,000 (up to ₦12 million) | 18% |
| Next ₦13,000,000 (up to ₦25 million) | 21% |
| Next ₦25,000,000 (up to ₦50 million) | 23% |
| Above ₦50 million | 25% |

Not every naira is taxed at the top rate. Higher earners pay a higher average rate, but each band only applies to the slice of income inside it.

## What reduces my taxable income?

Employee pension contributions (often 8%), the National Housing Fund (NHF, commonly 2.5% where it applies) and rent relief are deducted before the bands are applied. Employers may also take union dues, loans or cooperative savings from your pay, but those do not reduce tax.

## Worked example: ₦300,000 a month

Assume a gross salary of ₦3,600,000 a year, pension of 8% (₦288,000), NHF of 2.5% (₦90,000) and annual rent of ₦600,000, which gives rent relief of 20% (₦120,000).

| Step | Amount |
| --- | --- |
| Gross income | ₦3,600,000 |
| Less pension, NHF and rent relief (₦498,000) | ₦3,102,000 chargeable |
| Tax on the first ₦800,000 at 0% | ₦0 |
| Tax on the next ₦2,200,000 at 15% | ₦330,000 |
| Tax on the remaining ₦102,000 at 18% | ₦18,360 |
| **PAYE for the year** | **₦348,360 (about ₦29,030 a month)** |

Take-home is roughly ₦2,873,640 a year, or about ₦239,470 a month, before other deductions. This is an illustration: pension and NHF are usually worked out on specific pay components rather than gross pay, so your payslip may differ.

## Who pays no PAYE?

Income up to ₦800,000 a year is taxed at 0%, and people earning the national minimum wage or less are exempt.

## How do I estimate my own take-home pay?

Roughly: gross, minus pension, minus NHF, minus PAYE, minus other deductions, equals take-home. Try the [Salary and PAYE calculator](/tools/salary-calculator), which uses the 2026 bands by default. It also has a legacy CRA mode, useful for comparing against older payslips. It is an educational estimate, not a substitute for payroll or professional advice.

## Sources and further reading

- [PwC Tax Summaries: Nigeria individual significant developments](https://taxsummaries.pwc.com/nigeria/individual/significant-developments)
- [KPMG: Nigeria, reforms of the personal income tax regime](https://assets.kpmg.com/content/dam/kpmgsites/xx/pdf/2025/09/fa25-168.pdf.coredownload.inline.pdf)
$body$,
  (select id from public.categories where slug = 'money'),
  array[$q$paye$q$,$q$tax$q$,$q$salary$q$,$q$nigeria tax act$q$], 'guide', 'published', '2026-09-10T08:00:00+01:00',
  $q$Plain-language guide to Nigerian PAYE under the Nigeria Tax Act 2025: the 2026 bands, the ₦800,000 tax-free slice, rent relief, pension and NHF.$q$, $q$nigerian paye tax 2026$q$, $faq$[{"q": "Is CRA still used in Nigeria?", "a": "No. The Consolidated Relief Allowance was removed from 1 January 2026. A rent relief of 20% of annual rent, capped at ₦500,000, replaced it."}, {"q": "How much of my income is tax-free in 2026?", "a": "The first ₦800,000 of chargeable income each year is taxed at 0%."}, {"q": "What is the highest PAYE rate now?", "a": "25%, on chargeable income above ₦50 million a year."}, {"q": "Does everyone get rent relief automatically?", "a": "No. You can claim 20% of the annual rent you pay, up to ₦500,000, and you must be able to show proof of the rent."}]$faq$::jsonb, array['salary-calculator']
),
(
  'nysc-allowance-guide', $q$NYSC allowance and budgeting$q$, $q$How to plan corps member income, extras and a realistic monthly budget.$q$, $q$Corps members receive a monthly federal allowance, sometimes topped up by the state or the place of primary assignment. Rates change, so confirm the current figure officially. List your allowance, top-ups and side income, subtract fixed costs, and multiply the monthly allowance by 12 for a rough service-year total.$q$,
  $body$Corps members receive a monthly federal allowance. Some states or places of primary assignment (PPAs) add top-ups. Rates change, so always confirm the current official figure.

## How do I build a simple monthly picture?

- Federal allowance (update it when a new figure is announced)
- State or PPA top-up, if any
- Side income, such as teaching or freelancing
- Fixed costs: your share of rent, transport, feeding and data

Subtract your fixed costs from your total income to see what is left for savings and extras.

## How do I project the full service year?

Multiplying the monthly allowance by 12 gives a rough full-service total before extras. Use it for savings goals, not as a guarantee of when payments will arrive.

Use the [NYSC allowance calculator](/tools/nysc-calculator) to plug in your numbers, and the [student budget calculator](/tools/student-budget-calculator) to plan day-to-day spending.
$body$,
  (select id from public.categories where slug = 'nysc'),
  array[$q$nysc$q$,$q$corps member$q$,$q$allowance$q$,$q$budget$q$], 'guide', 'published', '2026-09-10T08:00:00+01:00',
  $q$How to plan corps member income, top-ups and monthly budget during NYSC.$q$, $q$nysc allowance$q$, $faq$[{"q": "Is the NYSC allowance the same in every state?", "a": "The federal allowance is the same, but some states or PPAs add top-ups, so what you receive in total can differ."}, {"q": "What is the current NYSC allowance?", "a": "The figure changes, so confirm it from official NYSC announcements. Our calculator lets you enter the current amount yourself."}, {"q": "Can I rely on the 12-month projection?", "a": "Treat it as a rough savings target. It does not guarantee the timing of payments."}]$faq$::jsonb, array['nysc-calculator','student-budget-calculator']
),
(
  'loan-interest-basics', $q$Loan interest basics$q$, $q$How amortising loan payments work and how to read the total cost of credit.$q$, $q$Most personal loans are repaid in equal instalments that cover the period's interest plus some principal. Early payments are mostly interest and later ones clear more principal. Compare total repayment and total interest, not only the monthly figure, and check fees and insurance, which can raise the real cost.$q$,
  $body$Most personal loans use amortising payments: each instalment covers the interest for the period plus some principal. Early months are interest-heavy, and later months clear more principal.

## What drives the monthly payment?

- Principal (how much you borrow)
- Annual interest rate
- Term in months

## Why does total cost matter?

Compare total repayment (all instalments added up) and total interest, not only the monthly figure. Fees, insurance and default charges can raise the real cost beyond the headline rate.

Estimate your own numbers with the [Loan calculator](/tools/loan-calculator), and confirm final terms with your bank or lender.
$body$,
  (select id from public.categories where slug = 'money'),
  array[$q$loan$q$,$q$interest$q$,$q$amortisation$q$], 'guide', 'published', '2026-09-10T08:00:00+01:00',
  $q$How amortising loan payments work and how to read the total cost of credit.$q$, $q$loan interest basics$q$, $faq$[{"q": "What decides my monthly loan payment?", "a": "The amount you borrow, the annual interest rate and the length of the loan in months."}, {"q": "Why are early loan payments mostly interest?", "a": "Interest is charged on the balance still owed, which is highest at the start. As the balance falls, more of each instalment goes to principal."}, {"q": "What should I compare between two loans?", "a": "Compare the total repayment and total interest, plus any fees, insurance or default charges, not just the monthly instalment."}]$faq$::jsonb, array['loan-calculator']
)
on conflict (slug) do nothing;
