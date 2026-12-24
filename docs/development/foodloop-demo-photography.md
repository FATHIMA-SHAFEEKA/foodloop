# FoodLoop — demonstration photography

After Batch 27J.2.1, while the seeded listings remain active, stop the local
demo servers (if running) and run from the backend directory:

```powershell
npx.cmd tsc --project prisma/tsconfig.demo.json
npx.cmd tsx prisma/demo-images.ts
```

The import validates the isolated database identity, exact fixture owners and
titles, eligibility, image bytes, and existing galleries before uploading.
It uses the authenticated multipart endpoint with CSRF protection, verifies
both owner and eligible receiver image reads, verifies that guest and unrelated
donor image requests are rejected, and revokes its own temporary sessions.
No production or development database is targeted. No seed reset or migration
is necessary. Do not run the import concurrently with the demo server.

Six active listings each receive one original illustrative photograph.
The completed listing is intentionally untouched: uploads to terminal listings
are prohibited by the business rules. The photographs are synthetic and no
listing represents food that can actually be collected.

If interrupted, rerun once the cause is resolved. The import accepts exactly
one already-installed, byte-matching generated image per listing; otherwise it
refuses to overwrite a gallery. An expired or altered fixture also stops the
import. Do not remove the lock file unless you have checked that no prior
import is still running. The lock is located under the external demo directory.

The demo's source photographs are tracked with the seed source; processed
images, credentials and local runtime files remain outside the repository.
