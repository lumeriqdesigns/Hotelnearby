# WP18 build-failure investigation

## Source corrections made

The supplied WP18 archive was inspected directly. The following source defects were found and corrected:

1. `middleware.ts`: `NextRequest` was imported as a type but instantiated with `new NextRequest(...)`. It is now imported as a runtime value.
2. `app/admin/actions.ts`: `publicEnv` was referenced while validating uploaded town-cover URLs but was not imported from `@/lib/env`.
3. `app/api/cron/emails/route.ts`: `getClientIp`, `ipHash`, `rateLimit`, and `RATE_LIMIT_POLICY` were referenced without imports.
4. `app/provider/(workspace)/page.tsx`: `GlassCard` was rendered but not imported.
5. `app/provider/onboarding/actions.ts`: `RATE_LIMIT_POLICY` was referenced but not imported.
6. `lib/privacy.ts`: `isIP` was called without importing it from `node:net`.
7. `components/admin/posts/post-editor.tsx`: `Image` was imported twice (Next.js image component and TipTap extension). The TipTap extension is now aliased to `TiptapImage` and its configuration updated.

## Checks performed

- `scripts/security-static-audit.mjs`: passed; 317 source files inspected.
- TypeScript/TSX syntax transpilation: passed; 304 files, zero syntax diagnostics.
- Source scan for unresolved names / duplicate identifiers: the above issues were corrected. The only remaining `TS2304` seen in the dependency-less local check is `__dirname` in `vitest.config.ts`, which is a Node type-context issue caused by missing installed `@types/node`.

## Checks not completed

A full `npm install` did not complete in this environment (it timed out), and the archive has no `package-lock.json`. Consequently this environment could not run a real `next build`, semantic TypeScript check with dependency typings, ESLint, Vitest, or Playwright. These fixes address concrete source defects, but this report does **not** claim that the production build is now confirmed green.

## Deployment instruction

Replace the deployed source with this corrected archive, install dependencies in the project environment, then run `npm run build`. If Vercel still fails, inspect the first actual `Error:` or `Type error:` line above its final `Failed to compile` summary; warnings about deprecated packages are not themselves proof of compilation failure.
