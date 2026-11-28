import { mount } from 'svelte';
import { i18n } from '@/lib/i18n/index.svelte';
import { theme } from '@/lib/theme.svelte';
import App from './App.svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('Side panel root element #app not found');

// Mount once the stored theme and language are applied, so the panel does not
// flash the defaults first.
Promise.all([theme.init(), i18n.init()]).finally(() => mount(App, { target }));
