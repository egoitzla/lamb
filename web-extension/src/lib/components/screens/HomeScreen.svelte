<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import { hrefTo, paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import AccountMenu from '../AccountMenu.svelte';
  import AppFooter from '../AppFooter.svelte';
  import LambLogo from '../LambLogo.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import SoonBadge from '../SoonBadge.svelte';
  import TeacherCheck from '../TeacherCheck.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  const context = getSessionContext();
  const session = $derived(context.session);

  const firstName = $derived(session.user.name.trim().split(/\s+/)[0] || session.user.email);
</script>

<ScreenHeader>
  {#snippet start()}
    <LambLogo class="size-8" alt="" />
    <span class="text-base font-bold text-fg">LAMB</span>
  {/snippet}
  {#snippet end()}
    <ThemeToggle />
    <AccountMenu {session} />
  {/snippet}
</ScreenHeader>

<main class="flex grow flex-col justify-center gap-6 px-6 pb-8">
  <div class="flex flex-col items-center gap-3 text-center">
    <h1 class="text-[30px] leading-tight font-bold tracking-tight text-fg">
      {t('home.greeting', { name: firstName })}
    </h1>
    <TeacherCheck />
    <a
      class="flex min-h-9 items-center gap-1 rounded-lg text-sm font-medium text-link hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
      href={hrefTo(paths.courseResources)}
    >
      {t('home.resourcesLink')}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M9 6l6 6-6 6" />
      </svg>
    </a>
  </div>

  <nav class="flex flex-col gap-4" aria-labelledby="home-manage">
    <h2 id="home-manage" class="text-[15px] font-semibold text-muted">
      {t('home.manageTitle')}
    </h2>

    <a
      class="flex flex-col gap-4 rounded-2xl border border-brand-line bg-brand-soft p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      href={hrefTo(paths.knowledgeBases)}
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
            <ellipse cx="12" cy="6" rx="7" ry="2.8" />
            <path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6" />
            <path d="M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6" />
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
        <span class="text-[19px] font-bold text-fg">{t('home.kbTitle')}</span>
        <span class="text-sm leading-snug text-muted">{t('home.kbDescription')}</span>
      </span>
    </a>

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
            <rect x="4" y="8" width="16" height="11" rx="3" />
            <path d="M12 4v4" />
            <circle cx="9" cy="13.5" r="1" />
            <circle cx="15" cy="13.5" r="1" />
          </svg>
        </span>
        <SoonBadge label={t('home.comingSoon')} />
      </span>
      <span class="flex flex-col gap-1">
        <span class="text-[19px] font-bold text-fg-soft">{t('home.assistantsTitle')}</span>
        <span class="text-sm leading-snug text-muted">{t('home.assistantsDescription')}</span>
      </span>
    </div>
  </nav>
</main>

<AppFooter />
