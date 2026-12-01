# arevalolance.com

![Banner](https://www.arevalolance.com/og.png)

This personal project is subject to change in terms of design, technology stack, and overall purpose. It serves as my digital playground, and as such, may be in a state of flux. Please use it only as a reference with discretion.

## Stack

- ContentLayer: Blog
- Next.js: Framework
- TailwindCSS: Styling
- Vercel: Deployment

## Running Locally

```
git clone https://github.com/arevalolance/dotcom.git
cd dotcom
pnpm install --frozen-lockfile
pnpm dev
```

## Deploying the koi pond

Use Node.js 22 and the pnpm version pinned in `package.json`. The pond reads and writes koi using the server-side `POSTGRES_URL`.

1. Set `POSTGRES_URL` in the Vercel Production environment to the site's existing guestbook database. Use a separate database for Vercel Preview deployments.
2. From the release checkout, run `pnpm install --frozen-lockfile`. With the target database's `POSTGRES_URL` exported in that shell, run `pnpm db:migrate` before promoting the app. The migration history starts with the original `guestbook_entries` table already present. The pond migrations add `guestbook_koi` and its optional `creator` and `message` columns.
3. Deploy the release commit to Vercel using the project's `pnpm build` command. Open `/#guestbook` in the deployment to check the pond and its design bucket.

_More over-engineered features and fun stuff are coming soon._

---

If you have any questions, send me an [email](mailto:hi@arevalolance.com).

