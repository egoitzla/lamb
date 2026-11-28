/**
 * English texts, the reference locale: every other locale must have the same keys.
 * `{name}` placeholders are filled in by `t()`.
 */
export const en = {
  'app.loading': 'Loading…',

  'header.toDark': 'Switch to dark mode',
  'header.toLight': 'Switch to light mode',
  'header.language': 'Language',
  'header.back': 'Back',

  'welcome.description': 'Access your learning assistants without leaving Moodle.',
  'welcome.start': 'Get started',
  'welcome.hint': 'Use the account of your LAMB server.',

  'role.title': 'How will you use LAMB?',
  'role.subtitle': 'Choose an option. We will only ask you this once.',
  'role.teacher': 'I am a teacher',
  'role.teacherDescription': 'I manage assistants and knowledge bases for my courses.',
  'role.student': 'I am a student',
  'role.studentDescription':
    'This option is still in development. Soon you will be able to use the assistants of your courses.',
  'role.inDevelopment': 'In development',

  'login.title': 'Log in',
  'login.subtitle': 'Connect with your LAMB account.',
  'login.server': 'Server',
  'login.serverHint': 'The LAMB address of your institution.',
  'login.email': 'Email',
  'login.emailPlaceholder': 'name@school.edu',
  'login.password': 'Password',
  'login.showPassword': 'Show password',
  'login.hidePassword': 'Hide password',
  'login.submit': 'Log in',
  'login.submitting': 'Logging in…',
  'login.failed': 'Login failed.',

  'home.greeting': 'Hello, {name}',
  'home.account': 'Account of {name}',
  'home.openLamb': 'Open LAMB',
  'home.logout': 'Log out',

  'assistants.loadFailed': 'Could not load your assistants.',

  'teacher.checking': 'Checking Moodle…',
  'teacher.yes': 'You are a teacher in this Moodle course',
  'teacher.no': 'You are not a teacher in this Moodle course',
  'teacher.notACourse': 'This is not a Moodle course page',
  'teacher.pageUnreadable': 'This page cannot be read',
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
