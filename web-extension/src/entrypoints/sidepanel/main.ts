import { mount } from 'svelte';
import { theme } from '@/lib/theme.svelte';
import App from './App.svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('Side panel root element #app not found');

// Mount once the stored theme is applied, so the panel does not flash the other one.
theme.init().finally(() => mount(App, { target }));
