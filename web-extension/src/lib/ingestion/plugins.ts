/**
 * Which ingestion plugin of the KB server takes a piece of content. In order:
 *
 * 1. The plugin the user picked for this item (`override`).
 * 2. The plugin the user saved as default for this type (`saved`).
 * 3. The detector's `preferredPlugins`, best first.
 * 4. If the detector allows it, any other plugin that takes the file type.
 *
 * A choice the server does not offer (any more) is skipped and reported in
 * `skipped`, so the interface can say so; it is never silently replaced.
 */
import { fetchIngestionPlugins } from '../api/knowledge-bases';
import type { SourceDetector } from '../sources/types';
import type { LambIngestionPlugin, LambSession } from '../types';

/** `file-ingest` plugins take an uploaded file; `remote-ingest` ones fetch it themselves. */
const FILE_INGEST = 'file-ingest';
const REMOTE_INGEST = 'remote-ingest';

/** The plugin-related part of a detector. */
export type PluginPreferences = Pick<SourceDetector, 'preferredPlugins' | 'allowFallback'>;

/**
 * A file type as the KB server writes it, as a bare lower-case extension:
 * `*.md` → `md`, `.PDF` → `pdf`.
 */
export function normalizeFileType(type: string): string {
  return type.trim().toLowerCase().replace(/^\*?\./, '');
}

/** Whether a plugin takes uploaded files with this extension. */
export function takesFileType(plugin: LambIngestionPlugin, extension: string): boolean {
  if (plugin.kind !== FILE_INGEST || !extension) return false;
  const wanted = normalizeFileType(extension);
  return (plugin.supported_file_types ?? []).some((type) => normalizeFileType(type) === wanted);
}

/**
 * The plugins that can take the content, best first: the detector's preferred
 * ones, then (if it allows a fallback) the rest by name. The same list feeds the
 * plugin pickers, so they never offer one that resolution would refuse.
 *
 * @param extension File type of the content, or null for remote content (a link
 *   that a `remote-ingest` plugin fetches itself).
 */
export function compatiblePlugins(
  detector: PluginPreferences,
  extension: string | null,
  plugins: readonly LambIngestionPlugin[],
): LambIngestionPlugin[] {
  const takes = (plugin: LambIngestionPlugin) =>
    extension === null ? plugin.kind === REMOTE_INGEST : takesFileType(plugin, extension);

  const preferred = detector.preferredPlugins
    .map((name) => plugins.find((plugin) => plugin.name === name))
    .filter((plugin): plugin is LambIngestionPlugin => plugin !== undefined && takes(plugin));
  if (!detector.allowFallback) return preferred;

  const others = plugins
    .filter((plugin) => takes(plugin) && !preferred.includes(plugin))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...preferred, ...others];
}

export type PluginResolution =
  | {
      status: 'resolved';
      plugin: LambIngestionPlugin;
      /** Where the choice came from. */
      source: 'override' | 'saved' | 'preferred' | 'fallback';
      /** Choices of the user that the server cannot apply, by name. */
      skipped: string[];
    }
  | { status: 'unavailable'; reason: 'no-compatible-plugin'; skipped: string[] };

/** The user's choices, if any; null or undefined when there is none. */
export interface PluginChoices {
  /** Picked for this one item. */
  override?: string | null;
  /** Saved as the default for this type in the extension settings. */
  saved?: string | null;
}

/** The plugin to ingest the content with. See the module comment for the order. */
export function resolvePlugin(
  detector: PluginPreferences,
  extension: string | null,
  plugins: readonly LambIngestionPlugin[],
  choices: PluginChoices = {},
): PluginResolution {
  const compatible = compatiblePlugins(detector, extension, plugins);
  const skipped: string[] = [];

  for (const source of ['override', 'saved'] as const) {
    const name = choices[source];
    if (!name) continue;
    const plugin = compatible.find((candidate) => candidate.name === name);
    if (plugin) return { status: 'resolved', plugin, source, skipped };
    skipped.push(name);
  }

  const [best] = compatible;
  if (!best) return { status: 'unavailable', reason: 'no-compatible-plugin', skipped };
  const source = detector.preferredPlugins.includes(best.name) ? 'preferred' : 'fallback';
  return { status: 'resolved', plugin: best, source, skipped };
}

/** Plugin lists by LAMB session: they only change when the KB server is redeployed. */
const cache = new Map<string, Promise<LambIngestionPlugin[]>>();

/** The KB server's plugins, asked once per session. A failed request is not kept. */
export function loadIngestionPlugins(
  session: Pick<LambSession, 'serverUrl' | 'token'>,
): Promise<LambIngestionPlugin[]> {
  const key = `${session.serverUrl}\n${session.token}`;
  let plugins = cache.get(key);
  if (!plugins) {
    plugins = fetchIngestionPlugins(session.serverUrl, session.token);
    cache.set(key, plugins);
    plugins.catch(() => cache.delete(key));
  }
  return plugins;
}

/** Forgets the cached plugin lists (e.g. on logout, or between tests). */
export function clearIngestionPluginCache(): void {
  cache.clear();
}
