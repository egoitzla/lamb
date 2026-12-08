<script lang="ts">
  import { push } from 'svelte-spa-router';
  import { t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import { roleItem } from '../../storage';
  import AppFooter from '../AppFooter.svelte';
  import BackButton from '../BackButton.svelte';
  import LambLogo from '../LambLogo.svelte';
  import LanguagePicker from '../LanguagePicker.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  /** The role is asked only once: once stored, the login screen is where a logged-out user starts. */
  async function chooseTeacher() {
    await roleItem.setValue('teacher');
    await push(paths.login);
  }
</script>

<ScreenHeader>
  {#snippet start()}
    <BackButton to={paths.welcome} />
  {/snippet}
  {#snippet end()}
    <ThemeToggle />
    <LanguagePicker />
  {/snippet}
</ScreenHeader>

<main class="flex grow flex-col justify-center gap-7 px-6 pb-7">
  <div class="flex flex-col items-center gap-3 text-center">
    <LambLogo class="size-16" />
    <h1 class="text-[26px] leading-tight font-bold tracking-tight text-fg">{t('role.title')}</h1>
    <p class="max-w-[300px] text-[15px] leading-normal text-muted">{t('role.subtitle')}</p>
  </div>

  <div class="flex flex-col gap-4">
    <button
      class="flex flex-col gap-4 rounded-2xl border border-brand-line bg-brand-soft p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
      type="button"
      onclick={chooseTeacher}
    >
      <span class="flex w-full items-center justify-between">
        <span
          class="flex size-14 items-center justify-center rounded-[14px] bg-brand-tile text-brand-tile-fg shadow-xs"
          aria-hidden="true"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="3" y="4" width="18" height="11" rx="1.5" />
            <path d="M7 19l2-4M17 19l-2-4M7 8h6M7 11h4" />
          </svg>
        </span>
        <span
          class="flex size-10 items-center justify-center rounded-full bg-accent text-white"
          aria-hidden="true"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M5 12h14" />
            <path d="M13 6l6 6-6 6" />
          </svg>
        </span>
      </span>
      <span class="flex flex-col gap-1">
        <span class="text-[19px] font-bold text-fg">{t('role.teacher')}</span>
        <span class="text-sm leading-snug text-muted">{t('role.teacherDescription')}</span>
      </span>
    </button>

    <!-- Not available yet: shown, but not interactive. -->
    <div
      class="flex cursor-not-allowed flex-col gap-4 rounded-2xl border border-dashed border-line bg-disabled-bg p-5"
      aria-disabled="true"
    >
      <span class="flex items-center justify-between">
        <span
          class="flex size-14 items-center justify-center rounded-[14px] bg-disabled-tile text-subtle shadow-xs"
          aria-hidden="true"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 9l10-5 10 5-10 5z" />
            <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
            <path d="M22 9v6" />
          </svg>
        </span>
        <span
          class="flex items-center gap-1.5 rounded-full bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning-fg"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          {t('role.inDevelopment')}
        </span>
      </span>
      <span class="flex flex-col gap-1">
        <span class="text-[19px] font-bold text-fg-soft">{t('role.student')}</span>
        <span class="text-sm leading-snug text-muted">{t('role.studentDescription')}</span>
      </span>
    </div>
  </div>
</main>

<AppFooter />
