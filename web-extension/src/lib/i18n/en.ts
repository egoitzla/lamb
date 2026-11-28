/**
 * English texts, the reference locale: every other locale must have the same keys.
 * `{name}` placeholders are filled in by `t()`.
 */
export const en = {
  'app.loading': 'Loading…',

  'header.toDark': 'Switch to dark mode',
  'header.toLight': 'Switch to light mode',
  'header.language': 'Language',

  'login.server': 'Server',
  'login.email': 'Email',
  'login.password': 'Password',
  'login.submit': 'Log in',
  'login.submitting': 'Logging in…',
  'login.failed': 'Login failed.',

  'user.server': 'Server',
  'user.type': 'Type',
  'user.orgRole': 'Org role',
  'user.openLamb': 'Open LAMB',
  'user.logout': 'Log out',

  'assistants.title': 'My assistants',
  'assistants.refresh': 'Refresh',
  'assistants.published': 'Published',
  'assistants.draft': 'Draft',
  'assistants.empty': 'You have not created any assistants yet.',
  'assistants.loading': 'Loading assistants…',
  'assistants.loadMore': 'Load more',
  'assistants.loadFailed': 'Could not load your assistants.',

  'teacher.checking': 'Checking Moodle…',
  'teacher.yes': 'Teacher in this Moodle course',
  'teacher.no': 'Not a teacher in this Moodle course',
  'teacher.notACourse': 'Not a Moodle course page',
  'teacher.pageUnreadable': 'Cannot read this page',
  'teacher.editModeOff': 'Turn edit mode on to confirm you are a teacher here',
  'teacher.noEditSwitch': 'No editing access detected in this course',
  'teacher.checkFailed': 'Could not check this course',

  'errors.network': 'Could not reach the LAMB server. Check the URL and that it is running.',
  'errors.sessionExpired': 'Your session has expired. Please log in again.',
  'errors.invalidUrl': 'Invalid server URL.',
  'errors.urlProtocol': 'The server URL must start with http:// or https://',
  'errors.profileFailed': 'Could not load your profile.',
};

export type MessageKey = keyof typeof en;

/** A locale's texts: exactly the keys of the English one. */
export type Messages = Record<MessageKey, string>;
