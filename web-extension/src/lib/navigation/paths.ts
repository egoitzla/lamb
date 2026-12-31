/**
 * Paths of the side panel's screens. They live in the URL hash
 * (`sidepanel.html#/knowledge-bases`), read by svelte-spa-router.
 * Screens navigate with these instead of writing paths by hand.
 */
export const paths = {
  // Without a session.
  welcome: '/welcome',
  role: '/role',
  login: '/login',

  // With a session.
  home: '/',
  knowledgeBases: '/knowledge-bases',
  newKnowledgeBase: '/knowledge-bases/new',
  knowledgeBase: (id: string) => `/knowledge-bases/${encodeURIComponent(id)}`,
  addMaterials: (id: string) => `/knowledge-bases/${encodeURIComponent(id)}/add`,
  courseResources: '/course-resources',
  chat: '/chat',
} as const;

/** `href` of a link to `path`: the router reads the hash. */
export function hrefTo(path: string): string {
  return `#${path}`;
}
