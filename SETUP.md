# Trades — Monochromatic Cloud Trading Journal (XAUUSD · US100 · US30)

## 1. Supabase Cloud Setup (1-Time)
1. Go to **https://supabase.com** → open your project.
2. Open **SQL Editor → New query**, paste the contents of `supabase-schema.sql`, and click **Run**.
3. Go to **Project Settings → Data API** and copy your **API URL** (format: `https://xxxx.supabase.co`).
4. Go to **Project Settings → API Keys** and copy your **Publishable key** (do NOT use Secret key).
5. *(Optional for instant signup without email verification)*: Go to **Authentication → Providers → Email** and turn OFF **Confirm email**.

## 2. Deploy Online (Free HTTPS via Netlify Drop)
1. Open **https://app.netlify.com/drop** (or your existing site's **Deploys** tab).
2. Drag & drop the **`trading-journal`** folder (or this extracted package folder).
3. You will get a live `https://...netlify.app` link in ~10 seconds.

## 3. Install on Phone as an App
- **Android (Chrome):** Open the Netlify link → tap **⊕ INSTALL APP** (or `⋮` → **Install app**).
- **iPhone (Safari):** Open the Netlify link in **Safari** → tap **Share (□↑)** → **Add to Home Screen**.

## 4. Connect Cloud in the App
1. Tap **☁ CLOUD** in the app.
2. Paste your **API URL** (`https://xxxx.supabase.co`) and **Publishable key** → tap **CONNECT CLOUD**.
3. Enter any email + password (min 6 chars) and tap **CREATE ACCOUNT** (or **SIGN IN**).
4. Tap **↑ PUSH LOCAL TO CLOUD** if you want to upload existing local trades.
