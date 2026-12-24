# FoodLoop — populated visual review

After seeding the isolated local demo and importing all six photographs, start
the API using `npx.cmd tsx prisma/demo-server.ts` in backend and the frontend
using `npm.cmd run dev -- --config vite.demo.config.ts` in frontend.
Do not use the ordinary development server or the test E2E web-server config.

From backend, validate `prisma/tsconfig.demo.json` then run:

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
npx.cmd tsx prisma/demo-visual-review.ts "$HOME\FoodLoop-demo\visual-review-$stamp"
```

The script verifies the real demo identity and all six seeded images before
opening separate Chromium contexts for guest, donor and receiver. It captures
18 pages at 1440 and 390 pixels (36 screenshots), verifying populated metrics,
gallery rendering, key page elements and horizontal overflow. It uses the
real UI login and authenticated image routes, revokes its own sessions after
capture, and never reveals pickup codes, changes listings, reserves food,
updates notification status, or resets the database.

Review output resides outside the repository. Only PNG images and
`visual-review.json` should be archived for review. The demo.env file,
processed uploads, browser credentials, and DB secrets must not be shared.
Horizontal overflow is recorded as a review finding instead of preventing
capture. Screenshots are evidence for manual design review, not proof of
complete accessibility or release readiness.
