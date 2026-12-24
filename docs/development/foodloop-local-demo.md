# FoodLoop — local portfolio demonstration

This demonstration is fictional and is not a functioning food distribution
service. Names, organizations, pickup descriptions, and food records are
invented. Do not use these accounts to arrange real food collection.

The demo uses a dedicated MySQL schema `foodloop_demo`, a local schema-scoped
user `foodloop_demo_app@127.0.0.1`, and API/frontend ports 5601/5617. Local
credentials and image files live outside the repository under
`$HOME/FoodLoop-demo/`. Ordinary development and test configurations are not
modified. Never commit or share the external `demo.env` file.

## Run after explicitly provisioning the local database

From backend, with dependencies already installed:

```powershell
npx.cmd prisma generate --config prisma.demo.config.ts
npx.cmd tsc --project prisma/tsconfig.demo.json
npx.cmd tsx --test prisma/demo-environment.test.ts
npx.cmd prisma migrate deploy --config prisma.demo.config.ts
npx.cmd prisma migrate status --config prisma.demo.config.ts
npx.cmd tsx prisma/demo-seed.ts
```

The seed checks the live database identity and refuses an existing account or
listing history. It does not implement a destructive reset. It creates
synthetic verified accounts and uses the actual API's publication,
reservation, cancellation, pickup verification, collection, impact and
notification logic for the rest of the workflow. If interrupted, stop and
inspect the relevant stage rather than rerunning or deleting data blindly.

Then open two terminals:

```powershell
# From backend
npx.cmd tsx prisma/demo-server.ts
```

```powershell
# From frontend
npm.cmd run dev -- --config vite.demo.config.ts
```

Open http://127.0.0.1:5617 in a separate browser profile or private window
to avoid sharing development session cookies across localhost ports.
Do not run demo and development in the same browser cookie context.

Sign in with `kitchen@foodloop.example.test` or
`receiver@foodloop.example.test` using the locally configured demonstration
password. The other two accounts are listed by the seed.

Deadlines are real relative timestamps. The 18–48 hour windows for active
listings are fictional demo windows, not recommendations for storing actual food. Active sample listings eventually
expire intentionally; they are not refreshed or reset automatically. Privacy,
authorization and pickup verification behave as in the normal application.

This local setup is not a production deployment configuration. The generated
demo account identities must not be imported into a real service. Food
photographs and final screenshot review are a subsequent batch.
