/**
 * SharePoint sites LAMB can take files from: OneDrive accounts and team sites of the
 * university. Each needs host permission (`wxt.config.ts` reads this list), so other
 * organisations are added here rather than asking for all of `*.sharepoint.com`: the
 * requests carry the user's Microsoft session.
 */
export const SHAREPOINT_HOSTS: readonly string[] = [
  'upvehueus-my.sharepoint.com',
  'upvehueus.sharepoint.com',
];
