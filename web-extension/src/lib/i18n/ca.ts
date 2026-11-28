import type { Messages } from './en';

export const ca: Messages = {
  'app.loading': 'Carregant…',

  'header.toDark': 'Canvia al mode fosc',
  'header.toLight': 'Canvia al mode clar',
  'header.language': 'Idioma',
  'header.back': 'Torna',

  'welcome.description': "Accedeix als teus assistents d'aprenentatge sense sortir de Moodle.",
  'welcome.start': 'Comença',
  'welcome.hint': 'Fes servir el compte del teu servidor LAMB.',

  'role.title': 'Com faràs servir LAMB?',
  'role.subtitle': "Tria una opció. Només t'ho preguntarem aquesta vegada.",
  'role.teacher': 'Soc professor/a',
  'role.teacherDescription': 'Gestiono assistents i bases de coneixement per als meus cursos.',
  'role.student': 'Soc alumne/a',
  'role.studentDescription':
    'Aquesta opció encara està en desenvolupament. Aviat podràs fer servir els assistents dels teus cursos.',
  'role.inDevelopment': 'En desenvolupament',

  'login.title': 'Inicia la sessió',
  'login.subtitle': "Connecta't amb el teu compte de LAMB.",
  'login.server': 'Servidor',
  'login.serverHint': "L'adreça de LAMB del teu centre.",
  'login.email': 'Correu electrònic',
  'login.emailPlaceholder': 'nom@centre.edu',
  'login.password': 'Contrasenya',
  'login.showPassword': 'Mostra la contrasenya',
  'login.hidePassword': 'Amaga la contrasenya',
  'login.submit': 'Entra',
  'login.submitting': 'Entrant…',
  'login.failed': "No s'ha pogut iniciar la sessió.",

  'home.greeting': 'Hola, {name}',
  'home.account': 'Compte de {name}',
  'home.openLamb': 'Obre LAMB',
  'home.logout': 'Tanca la sessió',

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
