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
  'home.manageTitle': 'What do you want to manage?',
  'home.kbTitle': 'Knowledge bases',
  'home.kbDescription': 'Browse your knowledge bases and the ones shared with you.',
  'home.assistantsTitle': 'Assistants',
  'home.assistantsDescription': 'Create and configure the assistants of your courses.',
  'home.comingSoon': 'Coming soon',

  'assistants.loadFailed': 'Could not load your assistants.',

  'kb.title': 'Knowledge bases',
  'kb.help': 'What is a knowledge base?',
  'kb.helpText':
    'A collection of documents your assistants answer from. “Only you”: other teachers do not see it, but the assistants that use it do answer with its content. “Visible to your organization”: other teachers can use it in their assistants.',
  'kb.search': 'Search knowledge bases',
  'kb.searchPlaceholder': 'Search by name or description',
  'kb.clearSearch': 'Clear search',
  'kb.ownerFilter': 'Show',
  'kb.filterAll': 'All',
  'kb.filterMine': 'Mine',
  'kb.filterShared': 'Shared',
  'kb.usedOnly': 'Only those used in your assistants',
  'kb.countOne': '1 knowledge base',
  'kb.count': '{count} knowledge bases',
  'kb.countFiltered': '{shown} of {total} knowledge bases',
  'kb.loading': 'Loading knowledge bases…',
  'kb.loadFailed': 'Could not load your knowledge bases.',
  'kb.retry': 'Try again',
  'kb.firstTitle': 'You have no knowledge bases yet',
  'kb.firstText':
    'Create one in LAMB and it will show up here, with the ones other teachers share with you.',
  'kb.createInLamb': 'Create one in LAMB',
  'kb.noMatchQuery': 'No knowledge base matches “{query}”',
  'kb.noMatchFilters': 'No knowledge base matches these filters',
  'kb.clearSearchAndFilters': 'Clear search and filters',
  'kb.clearFilters': 'Clear filters',
  'kb.onlyYou': 'Only you',
  'kb.organization': 'Visible to your organization',
  'kb.sharedBy': 'By {name}',
  'kb.sharedWithYou': 'Shared with you',
  'kb.usedInOne': 'In 1 of your assistants',
  'kb.usedIn': 'In {count} of your assistants',
  'kb.detailLoadFailed': 'Could not load this knowledge base.',
  'kb.usedBy': 'Used by',
  'kb.notUsed': 'None of your assistants uses it yet.',
  'kb.notFound': 'This knowledge base is not among yours.',
  'kb.usageUnknown': 'Your assistants could not be read.',
  'kb.documents': 'Documents',
  'kb.noDocuments': 'No documents yet.',
  'kb.documentCountOne': '1 document',
  'kb.documentCount': '{count} documents',
  'kb.addedOn': 'Added {date}',
  'kb.processing': '{count} being processed',
  'kb.failed': '{count} failed',
  'kb.addMaterials': 'Add materials',
  'kb.openInLamb': 'Open in LAMB',

  'teacher.checking': 'Checking Moodle…',
  'teacher.yes': 'You are a teacher in this Moodle course',
  'teacher.no': 'You are not a teacher in this Moodle course',
  'teacher.notACourse': 'This is not a Moodle course page',
  'teacher.pageUnreadable': 'This page cannot be read',
  'teacher.editModeOff': 'Turn edit mode on to confirm you are a teacher here',
  'teacher.noEditSwitch': 'No editing access detected in this course',
  'teacher.checkFailed': 'Could not check this course',

  'resources.mark': 'LAMB can add this to a knowledge base',

  'errors.network': 'Could not reach the LAMB server. Check the URL and that it is running.',
  'errors.sessionExpired': 'Your session has expired. Please log in again.',
  'errors.kbServerOffline':
    'The knowledge base server is not available right now. Try again in a while.',
  'errors.invalidUrl': 'Invalid server URL.',
  'errors.urlProtocol': 'The server URL must start with http:// or https://',
  'errors.profileFailed': 'Could not load your profile.',
};

export type MessageKey = keyof typeof en;

/** A locale's texts: exactly the keys of the English one. */
export type Messages = Record<MessageKey, string>;
