# Project Airlock (GitHub-Backed + Vercel)

A lightweight, personal idea parking lot backed by `projects.json` inside this GitHub repository.

## Files Included
- `index.html` — Single-file frontend (pre-loaded with GSL / EthicalGuard, Smart 20L Water Can Dispenser, and Nest Sutripuram).
- `projects.json` — Your project data stored directly in GitHub.
- `api/save.js` — Vercel Serverless Function that commits changes to `projects.json` via the GitHub REST API.
- `api/remind.js` — Vercel Cron endpoint that checks for Bench items ≥ 30 days old and missing Active daily check-ins, and emails you via Resend.
- `vercel.json` — Schedules `/api/remind` to run every 2 days at 08:00 UTC.

## 1. Push to GitHub
```bash
cd project-airlock
git init
git add .
git commit -m "Initial commit: Project Airlock"
gh repo create project-airlock --private --source=. --remote=origin --push
```
*(Or create a repo manually on github.com and push to `origin main`.)*

## 2. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New…** → **Project**.
2. Import your `project-airlock` repository.
3. Leave the Framework Preset as **Other** and click **Deploy**.

## 3. Set Environment Variables in Vercel
In **Project Settings → Environment Variables**, add:
- `GITHUB_REPO` — e.g. `PraveenRamR/project-airlock`
- `GITHUB_BRANCH` — `main`
- `GITHUB_TOKEN` — Fine-grained GitHub Personal Access Token with **Contents: Read and write** on this repo
- `AIRLOCK_PASSWORD` — Password required by `/api/save`; the site prompts for it before saving. Set this before adding `GITHUB_TOKEN`, otherwise anyone could overwrite `projects.json`.
- `CRON_SECRET` — *(Recommended)* Random secret; Vercel Cron sends it as a Bearer token to `/api/remind`.
- `RESEND_API_KEY` — *(Optional)* API key from [resend.com](https://resend.com) for automated email reminders
- `REMINDER_EMAIL` — *(Optional)* Your email address to receive reminders
