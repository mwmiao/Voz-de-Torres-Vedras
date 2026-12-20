---
name: verify
description: Check a change in Voz de Torres Vedras in a real browser before calling it done. Use after any page, navigation or data change.
---

1. `bash scripts/check.sh` must pass. Paste its last lines in the report.
2. Use a database copy: `DATABASE_URL=file:./build-check.db npx prisma migrate deploy && npm run data:bootstrap` (it lands in `data/`), then start `npm run dev` with the same `DATABASE_URL` in the background. Never use `data/voz-torres-vedras.db`.
3. Open the changed page in the built-in browser at 375 px and at 1440 px, including the mobile menu and the "Mais" menu.
4. Exercise the change, then one input that should fail (an out-of-range page number, an unknown filter value, an empty search) and confirm it fails safely.
5. Check that every value on the changed page links to its official source, and unverified items say "Não verificado".
6. Report with screenshots and any console errors. Stop the server and delete `data/build-check.db` when done.

If a step can't run, say which one and why instead of skipping it silently.
