import type { useRouter } from 'expo-router';

type AppRouter = ReturnType<typeof useRouter>;

/**
 * Go back if there is a screen to go back to; otherwise (page refreshed in the browser,
 * opened from a link) go to `fallback`, so a back button never does nothing.
 */
export function goBack(router: AppRouter, fallback: Parameters<AppRouter['replace']>[0] = '/tabs') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
