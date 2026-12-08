<script lang="ts">
  import illustration from '@/assets/lamb-illustration.png';
  import { push } from 'svelte-spa-router';
  import { t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import AppFooter from '../AppFooter.svelte';
  import LanguagePicker from '../LanguagePicker.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';
</script>

<ScreenHeader>
  {#snippet end()}
    <ThemeToggle />
    <LanguagePicker />
  {/snippet}
</ScreenHeader>

<main class="flex grow flex-col items-center justify-center gap-7 px-8 pb-8">
  <img class="h-[232px] w-[210px] object-cover object-[50%_52%]" src={illustration} alt="" />

  <div class="flex flex-col items-center gap-2 text-center">
    <h1 class="text-[40px] leading-tight font-bold tracking-tight text-fg">LAMB</h1>
    <p class="text-xs font-semibold tracking-[0.08em] text-tagline uppercase">
      Learning Assistants Manager and Builder
    </p>
    <p class="mt-2 max-w-[290px] text-[15px] leading-normal text-muted">
      {t('welcome.description')}
    </p>
  </div>

  <div class="flex w-full flex-col items-center gap-3">
    <button
      class="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[15px] font-semibold text-white shadow-sm hover:bg-accent-hover"
      type="button"
      onclick={() => push(paths.role)}
    >
      {t('welcome.start')}
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M5 12h14" />
        <path d="M13 6l6 6-6 6" />
      </svg>
    </button>
    <p class="text-center text-[13px] leading-snug text-subtle">{t('welcome.hint')}</p>
  </div>
</main>

<AppFooter />
