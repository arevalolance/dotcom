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
npm install
npm run dev
```

The footer pond stores released koi in PostgreSQL. With `POSTGRES_URL` set for the site’s guestbook database, run `pnpm db:migrate` before deploying the pond. The migration adds `guestbook_koi` alongside the original signatures.

_More over-engineered features and fun stuff are coming soon._

---

If you have any questions, send me an [email](mailto:hi@arevalolance.com).

