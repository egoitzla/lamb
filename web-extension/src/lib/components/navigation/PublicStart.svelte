<script lang="ts">
  import { onMount } from 'svelte';
  import { replace } from 'svelte-spa-router';
  import { t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import { roleItem } from '../../storage';

  /**
   * Any address without a session ends here: the role is asked only once, so a
   * teacher who already picked it starts at the login screen.
   */
  onMount(async () => {
    const role = await roleItem.getValue();
    await replace(role === 'teacher' ? paths.login : paths.welcome);
  });
</script>

<p class="m-auto text-sm text-subtle">{t('app.loading')}</p>
