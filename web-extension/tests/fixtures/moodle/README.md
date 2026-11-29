# Captured Moodle pages

Pages of a real Moodle used by `tests/unit/moodle/real-pages.test.ts` to check that
the teacher detection still works with Moodle's real markup. The synthetic pages of
`tests/helpers/moodle.ts` cover edge cases; these catch changes in Moodle itself.

| File | Page | Account / state |
|---|---|---|
| `teacher-edit-on.html` | `course/view.php?id=10` | Teacher, edit mode on |
| `teacher-edit-off.html` | `course/view.php?id=10` | Teacher, edit mode off |
| `teacher-section.html` | `course/section.php?id=43` (a section of course 10) | Teacher, edit mode on |
| `student-role-switched.html` | `course/view.php?id=10` | Same account, role switched to student |
| `frontpage.html` | `/?redirect=0` | Site admin, edit mode on |

Source: `moodle.ikasten.io` (Moodle 4.x, Boost theme), a test course with no students,
captured on 2026-11-29. The capturing account is a site admin, so it sees the edit mode
switch on every page (front page included). The student page comes from Moodle's
"Switch role to… Student", not from a real student account: Moodle renders it as it
would for a student, plus a "Return to my normal role" link.

## What was changed from the original page

- **Trimmed:** the content of `.drawer`, `#region-main`, `#page-footer`,
  `.secondary-navigation`, `#aichat-container` and `.toast-wrapper` was replaced by a
  `<!-- trimmed for the LAMB test fixture -->` comment. Inline `<script>`s inside them
  were kept. The `<head>`, the navbar (with the edit mode switch) and every inline
  script are as Moodle served them.
- **Anonymized**, everywhere in the page, scripts included:

  | Original | Placeholder |
  |---|---|
  | `sesskey` (Moodle's CSRF token) | `SESSKEY_REMOVED` |
  | User's full name / initials | `Test Teacher` / `TT` |
  | User's first name (e.g. in the `local_aichat` plugin's greeting) | `Test` |
  | Course full name / short name | `Test course` / `TEST` |
  | Site name | `Moodle` |

  Numeric ids (course 10, section 43, user 41, context ids) and the site URL are kept:
  the tests rely on them, and they identify no one outside that Moodle.
  `real-pages.test.ts` fails if a fixture carries another `sesskey` value or names
  other than the placeholders in the places Moodle prints them.

It is the DOM after the page loaded (`document.documentElement.outerHTML`), which is
what the extension sees when it injects its scripts.

## Adding a page

1. Open the page in a browser, logged in with a **test** account, in a course with no
   real students.
2. In the DevTools console, run:

   ```js
   (() => {
     const text = (sel) => document.querySelector(sel)?.textContent.trim();
     const initials = document.querySelector('.usermenu .userinitials');
     const fullname = initials?.getAttribute('title');
     const courseLink = document.querySelector('.breadcrumb a[href*="course/view.php"]');
     // [original, placeholder]; longer strings first so a name inside another is not cut.
     const names = [
       [M.cfg.sesskey, 'SESSKEY_REMOVED'],
       [fullname, 'Test Teacher'],
       [fullname?.split(' ')[0], 'Test'],
       [courseLink?.getAttribute('title') ?? text('.page-header-headings h1'), 'Test course'],
       [courseLink?.textContent.trim(), 'TEST'],
       [text('.navbar-brand'), 'Moodle'],
     ].filter(([original]) => original && original.length > 1);

     const doc = document.documentElement.cloneNode(true);
     const trim = ['.drawer', '#region-main', '#page-footer', '.secondary-navigation',
       '#aichat-container', '.toast-wrapper'];
     for (const sel of trim) for (const el of doc.querySelectorAll(sel)) {
       const scripts = [...el.querySelectorAll('script:not([src])')];
       el.replaceChildren(document.createComment(' trimmed for the LAMB test fixture '), ...scripts);
     }
     for (const el of doc.querySelectorAll('.usermenu .userinitials')) el.textContent = 'TT';
     let html = '<!DOCTYPE html>\n' + doc.outerHTML;
     for (const [original, placeholder] of names) html = html.split(original).join(placeholder);
     copy(html);
     console.log('Copied. Left:', names.filter(([o]) => html.includes(o)).map(([, p]) => p));
   })();
   ```

3. Paste it into a new `.html` file here and **read it** for names, emails or anything
   else personal the script does not know about (new plugins print their own data).
   Then add its expectations to `PAGES` in `real-pages.test.ts`: a test fails while a
   fixture has none.
