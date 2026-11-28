import type { Messages } from './en';

export const eu: Messages = {
  'app.loading': 'Kargatzen…',

  'header.toDark': 'Aldatu modu ilunera',
  'header.toLight': 'Aldatu modu argira',
  'header.language': 'Hizkuntza',

  'login.server': 'Zerbitzaria',
  'login.email': 'Helbide elektronikoa',
  'login.password': 'Pasahitza',
  'login.submit': 'Sartu',
  'login.submitting': 'Sartzen…',
  'login.failed': 'Ezin izan da saioa hasi.',

  'user.server': 'Zerbitzaria',
  'user.type': 'Mota',
  'user.orgRole': 'Rola erakundean',
  'user.openLamb': 'Ireki LAMB',
  'user.logout': 'Amaitu saioa',

  'assistants.title': 'Nire laguntzaileak',
  'assistants.refresh': 'Eguneratu',
  'assistants.published': 'Argitaratua',
  'assistants.draft': 'Zirriborroa',
  'assistants.empty': 'Oraindik ez duzu laguntzailerik sortu.',
  'assistants.loading': 'Laguntzaileak kargatzen…',
  'assistants.loadMore': 'Kargatu gehiago',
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
