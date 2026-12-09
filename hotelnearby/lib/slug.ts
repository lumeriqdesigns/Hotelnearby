const MAX_SLUG_LENGTH = 80;

/** Create a URL-safe, accent-insensitive slug of at most 80 characters. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
}

/** Return the first available slug, appending -2, -3, etc. when necessary. */
export async function uniqueSlug(
  base: string,
  exists: (candidate: string) => boolean | Promise<boolean>,
): Promise<string> {
  const normalized = slugify(base) || 'item';
  if (!(await exists(normalized))) return normalized;

  for (let suffix = 2; ; suffix += 1) {
    const ending = `-${suffix}`;
    const candidate = `${normalized.slice(0, MAX_SLUG_LENGTH - ending.length).replace(/-+$/g, '')}${ending}`;
    if (!(await exists(candidate))) return candidate;
  }
}
