This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Development

The frontend expects the ASP.NET Core API at `http://localhost:5050` in local development:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

Useful routes:

- `/` - redirects to the reader application or login
- `/presentation` - 9-slide project presentation
- `/library` - reader library
- `/publisher` - publisher dashboard
- `/admin` - admin dashboard
- `/read/[chapterId]` - manga reader

## Presentation

The project presentation is implemented in `src/app/presentation/page.tsx`. Its diagrams are stored in `public/diagrams/`.

The complete workflow uses the Mermaid component in `src/components/MermaidWorkflow.tsx`. Change the Mermaid source in that component to update the workflow slide.

```powershell
npm run build
npm run lint
```

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## API proxy

Next.js forwards `/api/*` requests to the API configured in `next.config.ts`. In Docker, the default destination is the `api` container. In local development, it defaults to `http://localhost:5050`.

Authentication cookies are included in API requests, so login state is shared by the frontend and backend.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
