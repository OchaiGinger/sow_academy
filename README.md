This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Database TLS

For an Aiven PostgreSQL database, set `DATABASE_CA_CERT` in the deployment environment to the complete PEM contents of that service's CA certificate. When this variable is set, the Prisma PostgreSQL adapter uses the certificate and removes `sslmode` from `DATABASE_URL` so it does not override the TLS configuration. Leave it unset for providers that do not require a custom CA certificate.

The application opens PostgreSQL connections on demand, with a maximum of five connections per Node.js process and a 10-second idle timeout. This limit applies per Render instance, so include all instances, migrations, and other database clients when planning within Aiven's connection limit.

## Result PDF storage on Render

The app stores generated result PDFs in a private Cloudflare R2 bucket. For Render, add these environment variables to the web service:

```text
R2_ACCOUNT_ID=<Cloudflare account ID>
R2_ACCESS_KEY_ID=<R2 S3 access key ID>
R2_SECRET_ACCESS_KEY=<R2 S3 secret access key>
R2_BUCKET_NAME=sow-academy-results
R2_S3_ENDPOINT=https://<Cloudflare account ID>.r2.cloudflarestorage.com
```

Create the keys under **R2 Object Storage → Manage R2 API Tokens** with Object Read & Write permissions, scoped to the results bucket. Use the S3 Access Key ID and Secret Access Key from that page, not a general Cloudflare API token. Keep the bucket private and keep the secret only in Render's environment settings. Render serves short-lived signed R2 download links after checking the user's access.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
