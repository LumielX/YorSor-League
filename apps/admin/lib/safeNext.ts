const BASE = 'https://admin.invalid';

/** Post-login destination: only a same-site path; anything that could resolve to another origin becomes "/". */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || /[\\\u0000-\u001f]/.test(next) || /%5c|%2f%2f/i.test(next)) return '/';
  try {
    const url = new URL(next, BASE);
    return url.origin === BASE ? url.pathname + url.search + url.hash : '/';
  } catch {
    return '/';
  }
}
