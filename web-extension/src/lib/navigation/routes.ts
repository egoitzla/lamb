/**
 * Route tables of the side panel, one per area. The public table has only the
 * screens that need no session, so they cannot reach the others; moving between
 * the areas is up to the login state (see App.svelte), not to navigation.
 */
import AddMaterialsScreen from '../components/screens/AddMaterialsScreen.svelte';
import ChatScreen from '../components/screens/ChatScreen.svelte';
import CourseResourcesScreen from '../components/screens/CourseResourcesScreen.svelte';
import CreateKnowledgeBaseScreen from '../components/screens/CreateKnowledgeBaseScreen.svelte';
import PublicStart from '../components/navigation/PublicStart.svelte';
import Redirect from '../components/navigation/Redirect.svelte';
import HomeScreen from '../components/screens/HomeScreen.svelte';
import KnowledgeBaseScreen from '../components/screens/KnowledgeBaseScreen.svelte';
import KnowledgeBasesScreen from '../components/screens/KnowledgeBasesScreen.svelte';
import LoginScreen from '../components/screens/LoginScreen.svelte';
import RoleScreen from '../components/screens/RoleScreen.svelte';
import WelcomeScreen from '../components/screens/WelcomeScreen.svelte';
import { wrap } from 'svelte-spa-router/wrap';
import { paths } from './paths';

export const publicRoutes = {
  [paths.welcome]: WelcomeScreen,
  [paths.role]: RoleScreen,
  [paths.login]: LoginScreen,
  // Anything else, e.g. a session address left in the hash after logging out.
  '*': PublicStart,
};

export const sessionRoutes = {
  [paths.home]: HomeScreen,
  [paths.knowledgeBases]: KnowledgeBasesScreen,
  // Before `:id`, which would take `new` for one.
  [paths.newKnowledgeBase]: CreateKnowledgeBaseScreen,
  [`${paths.knowledgeBases}/:id`]: KnowledgeBaseScreen,
  [`${paths.knowledgeBases}/:id/add`]: AddMaterialsScreen,
  [paths.courseResources]: CourseResourcesScreen,
  [paths.chat]: ChatScreen,
  // Anything else, e.g. `/login` right after logging in.
  '*': wrap({ component: Redirect, props: { to: paths.home } }),
};
