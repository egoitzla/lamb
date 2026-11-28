<script lang="ts">
  /** Extension version, from the manifest (package.json `version`). */
  const version = browser.runtime.getManifest().version;
</script>

<footer class="flex items-center justify-between border-t border-line px-4 py-3.5 text-xs text-subtle">
  <span>v{version}</span>
  <a class="text-link underline" href="https://lamb-project.org" target="_blank" rel="noreferrer">
    lamb-project.org
  </a>
</footer>
