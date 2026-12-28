# Bostaurus Lab Public Website

Public marketing website for Bostaurus Lab, built with Next.js and ready for Vercel.

## Local development

```bash
npm install
npm run dev
```

## Validation

```bash
npm run typecheck
npm run build
```

## Environment

Copy `.env.example` to `.env.local` when the platform URL needs to change.

```env
NEXT_PUBLIC_PLATFORM_URL=https://bostorus-labs-main.vercel.app
SITE_URL=https://your-public-site.vercel.app
```

## Vercel

Import the `web` directory as a Vercel project. The included `vercel.json` declares the Next.js framework, install command, and production build command.

## Content note

The public copy reflects implemented Bostaurus customer, logistics, laboratory, reporting and access-control capabilities. Internal QA catalogue records and private configuration are intentionally excluded.
