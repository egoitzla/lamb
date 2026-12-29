import type { LambAssistant, LambKnowledgeBase, LambSession, LambUser } from '@/lib/types';

export const USER: LambUser = {
  name: 'Ada Lovelace',
  email: 'ada@example.org',
  user_id: 7,
  role: 'user',
  user_type: 'creator',
  organization_role: 'member',
  launch_url: 'http://lamb.test/?token=x',
};

export const SESSION: LambSession = {
  serverUrl: 'http://lamb.test',
  token: 'stored-token',
  user: USER,
};

/** Two own knowledge bases (one private, one visible to the organization) and a shared one. */
export const OWN_PRIVATE_KB: LambKnowledgeBase = {
  id: 'kb-1',
  name: 'guia_docente_2526',
  description: 'Guía docente oficial: competencias y evaluación.',
  is_owner: true,
  is_shared: false,
  shared_by: null,
};

export const OWN_SHARED_KB: LambKnowledgeBase = {
  id: 'kb-2',
  name: 'apuntes_python',
  description: '',
  is_owner: true,
  is_shared: true,
  shared_by: null,
};

export const SHARED_KB: LambKnowledgeBase = {
  id: 'kb-3',
  name: 'normativa_evaluacion',
  description: 'Normativa de evaluación de la facultad.',
  is_owner: false,
  is_shared: true,
  shared_by: 'Miren Agirre',
};

/** Made before LAMB 1.0: it can only be read. */
export const LEGACY_KB: LambKnowledgeBase = {
  id: '1',
  name: 'apuntes_antiguos',
  description: 'Apuntes del curso pasado.',
  is_owner: true,
  is_shared: false,
  shared_by: null,
  legacy: true,
};

/** An assistant that answers from the private and the shared knowledge base. */
export const ASSISTANT: LambAssistant = {
  id: 11,
  name: '7_Tutor_Python',
  description: null,
  published: true,
  published_at: null,
  RAG_collections: 'kb-1, kb-3',
};
