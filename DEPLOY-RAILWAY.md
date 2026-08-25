# 🚂 Reading Buddy — Railway Deployment Guide

## Prerequisites
- A GitHub account
- A Railway account (https://railway.com — sign in with GitHub)
- Your Groq API key

---

## STEP 1: Push to GitHub

Open Command Prompt or Terminal in your ReadingBuddy folder:

```bash
git init
git add .
git commit -m "Reading Buddy v3.0 - AI reading tutor"
```

Go to GitHub → New Repository:
- Repository name: `ReadingBuddy`
- Set to **Private**
- Do NOT add README (we already have one)

Then push:

```bash
git remote add origin https://github.com/YOUR_USERNAME/ReadingBuddy.git
git branch -M main
git push -u origin main
```

---

## STEP 2: Create Railway Project

1. Go to https://railway.com and sign in with GitHub
2. Click **"New Project"**
3. Choose **"Deploy from GitHub Repo"**
4. Select your **ReadingBuddy** repository
5. Railway will auto-detect Node.js and start building

---

## STEP 3: Set Environment Variables

In your Railway project dashboard:

1. Click on the **ReadingBuddy service**
2. Go to the **"Variables"** tab
3. Add these variables:

| Variable   | Value                                                  |
|------------|--------------------------------------------------------|
| `AI_URL`   | `https://api.groq.com/openai/v1/chat/completions`     |
| `AI_KEY`   | `gsk_YOUR_GROQ_API_KEY_HERE`                           |
| `AI_MODEL` | `llama-3.1-8b-instant`                                 |

> **Note:** Do NOT set PORT — Railway assigns it automatically.

4. Click **"Deploy"** or it will redeploy automatically

---

## STEP 4: Add Persistent Storage (Volume)

Railway's filesystem resets on every deploy. To keep learner data:

1. In your Railway project, click **"+ New"** → **"Volume"**
2. Name it: `reading-buddy-data`
3. Mount path: `/app/data`
4. Attach it to your ReadingBuddy service
5. Click **Deploy** to redeploy with the volume

This ensures the `data/reading-buddy-data.json` file persists across deploys.

---

## STEP 5: Generate a Public URL

1. In Railway, click on the **ReadingBuddy service**
2. Go to **"Settings"** tab
3. Under **"Networking"** → click **"Generate Domain"**
4. Railway will give you a URL like: `readingbuddy-production-xxxx.up.railway.app`
5. Share this URL with your teachers and learners!

---

## STEP 6: Verify Deployment

Open your Railway URL in a browser. You should see the Reading Buddy welcome screen.

Test:
- `https://your-url.railway.app/api/health` → should return JSON with `{ok: true}`
- Create a session, try reading a word
- Go to AI Generate tab, generate some words
- Check Teacher Dashboard

---

## Updating the App

Whenever you make changes:

```bash
git add .
git commit -m "Update description here"
git push
```

Railway will automatically redeploy.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Build fails | Check Railway build logs. Make sure `package.json` has no native modules. |
| AI features don't work | Check that `AI_KEY` is set correctly in Railway Variables. |
| Data lost after deploy | Make sure you attached a Volume at `/app/data`. |
| Speech recognition not working | Use Google Chrome. Must be on HTTPS (Railway provides this). |
| App not accessible | Check that you generated a domain in Settings → Networking. |

---

## Cost

Railway free tier includes:
- 500 hours of runtime per month
- $5 of free usage (enough for light use)
- For heavier school use, Railway Hobby plan is $5/month with more resources

---

## Quick Reference

| Item | Value |
|------|-------|
| Framework | Node.js + Express |
| AI Provider | Groq (free tier available) |
| Data Storage | JSON file + Railway Volume |
| Speech | Web Speech API (Chrome) |
| Repository | Private GitHub repo |
