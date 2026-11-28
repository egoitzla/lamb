import type { Messages } from './en';

export const es: Messages = {
  'app.loading': 'Cargando…',

  'header.toDark': 'Cambiar a modo oscuro',
  'header.toLight': 'Cambiar a modo claro',
  'header.language': 'Idioma',
  'header.back': 'Volver',

  'welcome.description': 'Accede a tus asistentes de aprendizaje sin salir de Moodle.',
  'welcome.start': 'Empezar',
  'welcome.hint': 'Usa la cuenta de tu servidor LAMB.',

  'role.title': '¿Cómo vas a usar LAMB?',
  'role.subtitle': 'Elige una opción. Solo te lo preguntaremos esta vez.',
  'role.teacher': 'Soy profesor/a',
  'role.teacherDescription': 'Gestiono asistentes y bases de conocimiento para mis cursos.',
  'role.student': 'Soy alumno/a',
  'role.studentDescription':
    'Esta opción todavía está en desarrollo. Pronto podrás usar los asistentes de tus cursos.',
  'role.inDevelopment': 'En desarrollo',

  'login.title': 'Iniciar sesión',
  'login.subtitle': 'Conéctate con tu cuenta de LAMB.',
  'login.server': 'Servidor',
  'login.serverHint': 'La dirección de LAMB de tu centro.',
  'login.email': 'Correo electrónico',
  'login.emailPlaceholder': 'nombre@centro.edu',
  'login.password': 'Contraseña',
  'login.showPassword': 'Mostrar contraseña',
  'login.hidePassword': 'Ocultar contraseña',
  'login.submit': 'Entrar',
  'login.submitting': 'Entrando…',
  'login.failed': 'No se ha podido iniciar sesión.',

  'home.greeting': 'Hola, {name}',
  'home.account': 'Cuenta de {name}',
  'home.openLamb': 'Abrir LAMB',
  'home.logout': 'Cerrar sesión',

  'assistants.loadFailed': 'No se han podido cargar tus asistentes.',

  'teacher.checking': 'Comprobando Moodle…',
  'teacher.yes': 'Eres docente en este curso de Moodle',
  'teacher.no': 'No eres docente en este curso de Moodle',
  'teacher.notACourse': 'No es una página de curso de Moodle',
  'teacher.pageUnreadable': 'No se puede leer esta página',
  'teacher.editModeOff': 'Activa el modo edición para confirmar que eres docente aquí',
  'teacher.noEditSwitch': 'No se ha detectado acceso de edición en este curso',
  'teacher.checkFailed': 'No se ha podido comprobar este curso',

  'errors.network':
    'No se ha podido conectar con el servidor de LAMB. Comprueba la URL y que esté en marcha.',
  'errors.sessionExpired': 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  'errors.invalidUrl': 'La URL del servidor no es válida.',
  'errors.urlProtocol': 'La URL del servidor debe empezar por http:// o https://',
  'errors.profileFailed': 'No se ha podido cargar tu perfil.',
};
