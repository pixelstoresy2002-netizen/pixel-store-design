/** Safely normalizes the dynamic path segment before a server-side lookup. */
export function normalizeServiceRouteIdentifier(value: string | undefined): string | undefined {
  try {
    const identifier = decodeURIComponent(value ?? '').trim().toLowerCase();
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(identifier) ? identifier : undefined;
  } catch {
    return undefined;
  }
}
