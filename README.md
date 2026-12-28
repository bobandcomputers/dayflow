# Dayflow

Plan daily goals, track focus time and keep a manual trading journal in one calendar. Dayflow tracks goal completion separately from profit and loss, so you can see how consistently you followed your plan on both winning and losing days.

**[Live app](https://dayflow.spongebobon.tech)** · [Run locally](#run-locally) · [Using the planner](#using-the-planner) · [Deploy with Supabase](#publishing-with-supabase) · [Cloudflare](#cloudflare-workers) · [Vercel](#vercel)

![Dayflow dashboard with daily goals, focus time, trading results and a month of progress rings](docs/images/dashboard.webp)

## Screenshots

The screenshots show the built-in demo account. Select an image to see it at full size.

<p align="center">
  <a href="docs/images/mobile-today.webp"><img src="docs/images/mobile-today.webp" width="32%" alt="Today on mobile: daily progress and scheduled goals"></a>
  <a href="docs/images/mobile-focus.webp"><img src="docs/images/mobile-focus.webp" width="32%" alt="Mobile focus timer set for a 25-minute session"></a>
  <a href="docs/images/mobile-trades.webp"><img src="docs/images/mobile-trades.webp" width="32%" alt="Mobile trading journal with monthly performance and trade history"></a>
</p>

<details>
<summary>Calendar and daily progress</summary>

![Monthly calendar showing goal completion and net P&L for each day, with the selected day's goals and focus sessions](docs/images/calendar.webp)

</details>

<details>
<summary>Trading journal and cumulative P&L</summary>

![Desktop trade history, monthly win rate and cumulative P&L chart](docs/images/trading-journal.webp)

</details>

<details>
<summary>Dashboard in light mode</summary>

![The same daily dashboard in the optional light theme](docs/images/light-mode.webp)

</details>

## Run locally

Dayflow uses Next.js, React, TypeScript, custom CSS and SVG charts. Use Node.js 24 and npm.

```sh
git clone https://github.com/bobandcomputers/dayflow.git
cd dayflow
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For a local production server use `npm run build` followed by `npm start`.

The first visit opens a demo. Its sample entries and any changes you make there are visible to anyone using that browser profile. To start a private planner, open the avatar menu and select **Create account**. Each new account starts empty. The avatar menu also contains profile settings and sign-out.

### Local accounts

With no Supabase configuration, the app uses Node's built-in SQLite on the server. The email address serves as a login identifier. Save the **one-time recovery code** shown after signup. If you forget your password, choose **Sign in → Forgot password?** and enter your email and recovery code. After a successful reset the app issues a replacement code and signs out older sessions. This mode does not send email.

The database lives in `data/dayflow.sqlite`, or in the directory set by `DAYFLOW_DATA_DIR`. Back it up using a SQLite-aware backup tool. Sessions last 30 days. Passwords use scrypt, session cookies are HTTP-only, and the server checks ownership and revision before writing. Keep the data directory outside public assets and use HTTPS when accessing the server remotely. A self-hosted instance needs one persistent writable volume. The SQLite mode is designed for local and personal use.

## Using the planner

- **Today:** the **Now** label and glowing green bar automatically show how much of the current goal’s scheduled time has passed. Goal start times use Tehran time (`Asia/Tehran`), including when traveling. If unfinished goals overlap, the latest start wins. Goals without a start time stay unhighlighted. Use play, pause and resume separately to log focus time. Choose **Add new** to create a goal, log focus time, record a trade or save a daily note. The bell lists outstanding goals. Click an entry to edit it.
- **Calendar:** choose any date to see its goals, sessions, trades and note. A ring shows the fraction of completed goals. Unscheduled days have no ring. Goal completion is independent of trading results. Select **Week** or **Month** to review the selected period through today. A streak counts consecutive days with at least one completed goal, including yesterday if today is still in progress.
- **Focus:** run a countdown or stopwatch, pause and resume, finish early, or discard a session. Elapsed time survives refreshes. A finished countdown is logged when the app is running or next opened. Sessions are credited to the start date in your chosen time zone. Planned time is the sum of scheduled goal durations.
- **Trades:** enter signed net P&L in your account currency, including any fees. Entry, exit, size, strategy, emotion and notes are optional. Period totals use the net P&L you enter. The chart shows cumulative P&L; use the pointer or arrow keys to inspect values. Win rate is the share of all recorded trades with positive net P&L. No broker or real-money trading integration is involved.
- **Profile & settings:** edit your display name, time zone, display currency and theme. Currency changes do not convert historical amounts.

## Publishing with Supabase

Choose the storage mode before recording important data. Supabase and local SQLite have separate accounts and databases. Switching modes does not transfer previous records.

1. Run [supabase.sql](supabase.sql) in your Supabase project's SQL Editor. This creates `public.planners` and uses row-level security to limit each signed-in user to their own row. Signed-out visitors use the browser demo.
2. Enable email and password authentication. Under **Authentication → URL Configuration**, allow `https://YOUR-DOMAIN` and `https://YOUR-DOMAIN/?recover=1`. For a dedicated project, set the Site URL to `https://YOUR-DOMAIN`. Configure [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before inviting users outside your Supabase team.
3. Set `NEXT_PUBLIC_SUPABASE_URL` to the HTTPS project URL and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the `sb_publishable_…` key from Supabase. Both values are embedded in the browser bundle at build time. **Never supply a secret or service role key.** For local builds use `.env.local`, following [.env.example](.env.example). Rebuild after changing either value.

### Cloudflare Workers

Use Node.js 24 and run `npm ci` first. Check the Worker name in [wrangler.jsonc](wrangler.jsonc) before deploying to your account.

```sh
npx wrangler login
npm run deploy:cloudflare
```

The deploy script runs `npm run build:cloudflare` and uploads the static `out/` directory with the headers in [public/_headers](public/_headers). The browser connects directly to Supabase. The local SQLite API and database stay off Cloudflare. To use your own domain, attach it to the Worker under **Settings → Domains & Routes**, then use that origin in the Supabase URL settings above.

### Dayflow account emails

[Preview the three account emails](docs/images/account-emails.webp)

Supabase sends the signup welcome, password reset, and email change confirmations through your configured mail provider. For [Resend SMTP](https://resend.com/docs/send-with-supabase-smtp), verify your sending domain and set the sender, `smtp.resend.com`, port `465`, and username `resend` in **Authentication → Email → SMTP Settings**. Enter a sending-only Resend API key as the SMTP password in Supabase. Keep the key out of the app. Disable click tracking to preserve one-time links.

To customize the messages, edit [supabase/emails.ts](supabase/emails.ts) and run `npm run build:emails -- https://YOUR-DOMAIN`. Use the HTTPS origin that serves `/email/mark.png` and `/email/orbit.png`. Omitting the origin uses Supabase’s `{{ .SiteURL }}` placeholder.

In **Authentication → Email → Templates**, paste each printed subject and the matching HTML from `supabase/generated/` into the source editor. Use `confirmation.html` for **Confirm sign up**, `recovery.html` for **Reset password**, and `email_change.html` for **Change email address**. Save each template. Supabase supplies `{{ .ConfirmationURL }}` when sending. Publishing the website updates the artwork; publish changes to the email text separately in Supabase.

### Vercel

Import the source as a Next.js project with Node.js 24. Set the two public Supabase variables in the project settings and deploy using the default Next.js build. The function filesystem does not preserve local SQLite writes.

### Verify the deployment

Create an account on the HTTPS site, follow the email confirmation link, and add a goal. Sign in from another browser and check that the goal appears there. Verify that a second account starts empty and that the password reset email opens the new password form on your domain.

Signed-in changes save automatically. The planner refreshes when the tab becomes visible and every 15 seconds while active. Concurrent edits use a revision check. If another device saved first, the app loads that version and prompts you to reapply the pending change. The local API accepts planners up to 5 MB per account. Each account is stored as one planner document, intended for personal-scale use.

## Checks

Run tests in the default SQLite configuration. If you have Supabase configured in `.env.local`, the empty variables below override it for the local build and browser tests. The browser suite starts a production server on port 3188 and uses a separate `data/test` directory. It uses installed Google Chrome on Linux when available. Otherwise install Playwright Chromium with `npx playwright install chromium`.

```sh
npm run typecheck
npm test
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npm run build
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= npm run test:e2e
```

The browser suite covers local sign-up, account separation, synchronization, recovery, repeating goals, timer persistence, notes, preferences and mobile trade entry.

The emerald glass artwork is an original Blender render. The [demo portrait](https://images.unsplash.com/photo-1500648767791-00dcc994a43e) is from Unsplash. Fonts and icons are bundled locally via Fontsource Outfit and Lucide.
