import type { Messages } from './en';

export const ca: Messages = {
  'app.loading': 'Carregant…',

  'header.toDark': 'Canvia al mode fosc',
  'header.toLight': 'Canvia al mode clar',
  'header.language': 'Idioma',

  'login.server': 'Servidor',
  'login.email': 'Correu electrònic',
  'login.password': 'Contrasenya',
  'login.submit': 'Entra',
  'login.submitting': 'Entrant…',
  'login.failed': "No s'ha pogut iniciar la sessió.",

  'user.server': 'Servidor',
  'user.type': 'Tipus',
  'user.orgRole': "Rol a l'organització",
  'user.openLamb': 'Obre LAMB',
  'user.logout': 'Tanca la sessió',

  'assistants.title': 'Els meus assistents',
  'assistants.refresh': 'Actualitza',
  'assistants.published': 'Publicat',
  'assistants.draft': 'Esborrany',
  'assistants.empty': 'Encara no has creat cap assistent.',
  'assistants.loading': 'Carregant assistents…',
  'assistants.loadMore': "Carrega'n més",
  'assistants.loadFailed': "No s'han pogut carregar els teus assistents.",

  'teacher.checking': 'Comprovant Moodle…',
  'teacher.yes': 'Ets docent en aquest curs de Moodle',
  'teacher.no': 'No ets docent en aquest curs de Moodle',
  'teacher.notACourse': 'No és una pàgina de curs de Moodle',
  'teacher.pageUnreadable': 'No es pot llegir aquesta pàgina',
  'teacher.editModeOff': 'Activa el mode edició per confirmar que hi ets docent',
  'teacher.noEditSwitch': "No s'ha detectat accés d'edició en aquest curs",
  'teacher.checkFailed': "No s'ha pogut comprovar aquest curs",

  'errors.network':
    "No s'ha pogut connectar amb el servidor de LAMB. Comprova l'URL i que estigui en marxa.",
  'errors.sessionExpired': 'La sessió ha caducat. Torna a iniciar la sessió.',
  'errors.invalidUrl': "L'URL del servidor no és vàlid.",
  'errors.urlProtocol': "L'URL del servidor ha de començar per http:// o https://",
  'errors.profileFailed': "No s'ha pogut carregar el teu perfil.",
};
