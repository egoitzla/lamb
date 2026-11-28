import type { Messages } from './en';

export const es: Messages = {
  'app.loading': 'Cargando…',

  'header.toDark': 'Cambiar a modo oscuro',
  'header.toLight': 'Cambiar a modo claro',
  'header.language': 'Idioma',

  'login.server': 'Servidor',
  'login.email': 'Correo electrónico',
  'login.password': 'Contraseña',
  'login.submit': 'Entrar',
  'login.submitting': 'Entrando…',
  'login.failed': 'No se ha podido iniciar sesión.',

  'user.server': 'Servidor',
  'user.type': 'Tipo',
  'user.orgRole': 'Rol en la organización',
  'user.openLamb': 'Abrir LAMB',
  'user.logout': 'Cerrar sesión',

  'assistants.title': 'Mis asistentes',
  'assistants.refresh': 'Actualizar',
  'assistants.published': 'Publicado',
  'assistants.draft': 'Borrador',
  'assistants.empty': 'Todavía no has creado ningún asistente.',
  'assistants.loading': 'Cargando asistentes…',
  'assistants.loadMore': 'Cargar más',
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
