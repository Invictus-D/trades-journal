# Trades — Prop Firm & Personal Trading Journal (PWA + Cloud Sync)

![License: MIT](https://img.shields.io/badge/License-MIT-white?style=flat-square)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Installable-080808?style=flat-square)

A fast, zero-dependency, mobile-first **Trading Journal & Prop Firm Tracker** built for **XAUUSD (Gold)**, **US100 (Nasdaq)**, **US30 (Dow Jones)**, and custom instruments — featuring **Multi-Account Management**, **Daily & Overall Drawdown Guardrails**, **Payouts & Cycle Reset**, **Day-Wise P&L Calendar**, **SVG Donut & Equity Analytics**, and **6 Themes** (including **Liquid Glass**).

## Screenshots
> *Screenshots coming soon (`screenshots/desktop-1.png`..`6.png` & `mobile-1.png`..`6.png`).*
<!--
### Desktop View (6)
| Overview Dashboard | Master Portfolio View | Day-Wise P&amp;L Calendar |
| :---: | :---: | :---: |
| ![Desktop Overview](screenshots/desktop-1.png) | ![Desktop Master](screenshots/desktop-2.png) | ![Desktop Calendar](screenshots/desktop-3.png) |

| Analytics &amp; Donut Charts | Trade Log &amp; Filters | Liquid Glass Theme |
| :---: | :---: | :---: |
| ![Desktop Analytics](screenshots/desktop-4.png) | ![Desktop Trade Log](screenshots/desktop-5.png) | ![Desktop Liquid Glass](screenshots/desktop-6.png) |

### Mobile View (6)
| Mobile Overview | Mobile Master | Mobile Calendar |
| :---: | :---: | :---: |
| ![Mobile Overview](screenshots/mobile-1.png) | ![Mobile Master](screenshots/mobile-2.png) | ![Mobile Calendar](screenshots/mobile-3.png) |

| Mobile Analytics | Mobile Trade Cards | Mobile Liquid Glass &amp; Menu |
| :---: | :---: | :---: |
| ![Mobile Analytics](screenshots/mobile-4.png) | ![Mobile Trade Cards](screenshots/mobile-5.png) | ![Mobile Liquid Glass](screenshots/mobile-6.png) |
-->

---

## Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Custom Properties, Grid/Flexbox, `backdrop-filter` Liquid Glass, Safe-Area Insets), Vanilla JavaScript (ES6+) |
| **Data Visualization** | Custom Inline SVG Equity Curve & SVG Donut Charts (Zero external chart libraries) |
| **Offline & PWA** | Web App Manifest (`manifest.json`), Service Worker (`sw.js`) with auto-update reload, HTML5 Canvas Image Compression |
| **Cloud Backend & DB** | Supabase (`@supabase/supabase-js` v2), PostgreSQL, Row Level Security (RLS), `localStorage` Offline Cache |
| **Native Android (Optional)** | Android SDK 35 (`WebView`, `WindowInsets`, `aapt2`, `d8`, `apksigner`) |
| **Deployment** | Netlify Drop / GitHub Pages / Vercel |

---

## Key Features
- **Multi-Account & Master Dashboard:** Track multiple funded/personal accounts separately, with a combined **Master** view that automatically excludes `BREACHED` accounts from portfolio totals.
- **Drawdown Guardrails:** Per-account **Account Size**, **Daily Drawdown Limit**, and **Overall Drawdown Limit** with live alerts, `MARK BREACHED` / `RESTORE`, and 1-click `+ NEW ACCOUNT`.
- **Payouts & Cycle Reset:** Record payouts per account (with Edit/Delete), optionally reset balance back to Account Size, or undo reset anytime.
- **Custom Pairs & Lot Calculator:** Built-in **XAUUSD, US100, US30** + add any custom symbol with `$/pt per 1.0 lot` for the built-in Position Size Calculator.
- **Visual Analytics:**
  - Day-Wise Green / Red / Yellow P&L Calendar + Weekly / Monthly Win-Loss Breakdown
  - 3 SVG Donut Charts (Outcome Split, Instrument Share, Direction & Win Rate)
  - Cumulative Equity Curve, Session Edge (`NY`, `London`, `Asian`, `Overlap`), and Setup / Psychology Tags Edge
- **6 Built-in Themes:** `Mono Dark`, `Mono Light`, `Gold Obsidian`, `Terminal`, `Ocean Slate`, and `Liquid Glass`.
- **Backup & Screenshots:** CSV Export, JSON Backup Export/Import, and automatic Canvas screenshot compression.

---

## Setup Guide

### 1. Supabase Cloud Database (Free Tier)
1. Create a free project at **[supabase.com](https://supabase.com)**.
2. Open **SQL Editor → New query**, paste the contents of `supabase-schema.sql`, and click **Run**.
3. Go to **Project Settings → Data API** and copy your **API URL** (e.g. `https://your-project.supabase.co`).
4. Go to **Project Settings → API Keys** and copy your **Publishable key** *(never use Secret keys in frontend code)*.

### 2. Host Online (Netlify / Vercel / GitHub Pages)
- **Netlify Drop:** Drag & drop this folder onto **[app.netlify.com/drop](https://app.netlify.com/drop)**.
- **GitHub Pages:** Push this repo to GitHub → **Settings → Pages → Deploy from branch (`main` / root)**.

### 3. Connect Cloud in the App
1. Open your live app → click **☰ Menu → ☁ CLOUD SYNC**.
2. Paste your **Supabase API URL** and **Publishable key**, then click **CONNECT CLOUD**.
3. *(Optional)* To pre-configure keys for your own private deployment, set `DEFAULT_SUPABASE_URL` and `DEFAULT_SUPABASE_ANON_KEY` at the top of `app.js`.

---

## License
Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

Developed by **Deepak** ♥ · Built with **Gemini**
