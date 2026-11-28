import type { Messages } from './en';

export const eu: Messages = {
  'app.loading': 'Kargatzen…',

  'header.toDark': 'Aldatu modu ilunera',
  'header.toLight': 'Aldatu modu argira',
  'header.language': 'Hizkuntza',
  'header.back': 'Itzuli',

  'welcome.description': 'Sartu zure ikaskuntza-laguntzaileetara Moodle utzi gabe.',
  'welcome.start': 'Hasi',
  'welcome.hint': 'Erabili zure LAMB zerbitzariko kontua.',

  'role.title': 'Nola erabiliko duzu LAMB?',
  'role.subtitle': 'Aukeratu aukera bat. Behin bakarrik galdetuko dizugu.',
  'role.teacher': 'Irakaslea naiz',
  'role.teacherDescription': 'Nire ikastaroetarako laguntzaileak eta ezagutza-baseak kudeatzen ditut.',
  'role.student': 'Ikaslea naiz',
  'role.studentDescription':
    'Aukera hau garapenean dago oraindik. Laster zure ikastaroetako laguntzaileak erabili ahal izango dituzu.',
  'role.inDevelopment': 'Garapenean',

  'login.title': 'Hasi saioa',
  'login.subtitle': 'Konektatu zure LAMB kontuarekin.',
  'login.server': 'Zerbitzaria',
  'login.serverHint': 'Zure ikastetxeko LAMB helbidea.',
  'login.email': 'Helbide elektronikoa',
  'login.emailPlaceholder': 'izena@ikastetxea.eus',
  'login.password': 'Pasahitza',
  'login.showPassword': 'Erakutsi pasahitza',
  'login.hidePassword': 'Ezkutatu pasahitza',
  'login.submit': 'Sartu',
  'login.submitting': 'Sartzen…',
  'login.failed': 'Ezin izan da saioa hasi.',

  'home.greeting': 'Kaixo, {name}',
  'home.account': 'Kontua: {name}',
  'home.openLamb': 'Ireki LAMB',
  'home.logout': 'Amaitu saioa',

  'assistants.loadFailed': 'Ezin izan dira zure laguntzaileak kargatu.',

  'teacher.checking': 'Moodle egiaztatzen…',
  'teacher.yes': 'Moodle ikastaro honetako irakaslea zara',
  'teacher.no': 'Ez zara Moodle ikastaro honetako irakaslea',
  'teacher.notACourse': 'Ez da Moodle ikastaro baten orria',
  'teacher.pageUnreadable': 'Ezin da orri hau irakurri',
  'teacher.editModeOff': 'Aktibatu edizio modua hemen irakaslea zarela egiaztatzeko',
  'teacher.noEditSwitch': 'Ez da edizio-baimenik detektatu ikastaro honetan',
  'teacher.checkFailed': 'Ezin izan da ikastaro hau egiaztatu',

  'errors.network':
    'Ezin izan da LAMB zerbitzariarekin konektatu. Egiaztatu URLa eta zerbitzaria martxan dagoela.',
  'errors.sessionExpired': 'Saioa iraungi da. Hasi saioa berriro.',
  'errors.invalidUrl': 'Zerbitzariaren URLa ez da baliozkoa.',
  'errors.urlProtocol': 'Zerbitzariaren URLak http:// edo https:// aurrizkiarekin hasi behar du',
  'errors.profileFailed': 'Ezin izan da zure profila kargatu.',
};
