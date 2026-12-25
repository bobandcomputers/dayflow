# Dayflow

Plan daily goals, track focus time and keep a manual trading journal in one calendar. Dayflow tracks goal completion separately from profit and loss, so you can see how consistently you followed your plan on both winning and losing days.

[Run locally](#run-locally) · [Using the planner](#using-the-planner) · [Deploy with Supabase and Vercel](#publishing-with-supabase-and-vercel)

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

- **Today:** check off goals, start a goal timer, or choose **Add new** to create a goal, log focus time, record a trade or save a daily note. The bell lists outstanding goals. Click an entry to edit it.
- **Calendar:** choose any date to see its goals, sessions, trades and note. A ring shows the fraction of completed goals. Unscheduled days have no ring. Goal completion is independent of trading results. Select **Week** or **Month** to review the selected period through today. A streak counts consecutive days with at least one completed goal, including yesterday if today is still in progress.
- **Focus:** run a countdown or stopwatch, pause and resume, finish early, or discard a session. Elapsed time survives refreshes. A finished countdown is logged when the app is running or next opened. Sessions are credited to the start date in your chosen time zone. Planned time is the sum of scheduled goal durations.
- **Trades:** enter signed net P&L in your account currency, including any fees. Entry, exit, size, strategy, emotion and notes are optional. Period totals use the net P&L you enter. The chart shows cumulative P&L; use the pointer or arrow keys to inspect values. Win rate is the share of all recorded trades with positive net P&L. No broker or real-money trading integration is involved.
- **Profile & settings:** edit your display name, time zone, display currency and theme. Currency changes do not convert historical amounts.

## Publishing with Supabase and Vercel

Choose the storage mode before recording important data. Supabase and local SQLite have separate accounts and databases. Switching modes does not transfer previous records.

1. Create a Supabase project and run [supabase.sql](supabase.sql) in its SQL Editor. The table uses row-level security with an ownership policy for authenticated users.
2. Enable email and password authentication. Configure Supabase's Site URL and allowed redirect URLs for the deployed origin and the password reset path `https://YOUR-DOMAIN/?recover=1`. Configure email delivery for confirmation and recovery messages.
3. Import the source into Vercel as a Next.js project. Use Node.js 24. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` before building. Use the project's publishable key or legacy anon key. **Never use a service role key in the browser.** To run this configuration locally, put these values in `.env.local` and restart the server.
4. Deploy. Check signup, email confirmation, password reset and sign-in from two browsers on the HTTPS origin. Verify a second account opens an empty planner. Vercel requires Supabase because its function filesystem does not preserve local SQLite writes.

Signed-in changes save automatically. The planner refreshes when the tab becomes visible and every 15 seconds while active. Concurrent edits use a revision check. If another device saved first, the app loads that version and prompts you to reapply the pending change. The local API accepts planners up to 5 MB per account. Each account is stored as one planner document, intended for personal-scale use.

## Checks

Run tests in the default SQLite configuration. The browser suite starts a production server on port 3188 and uses a separate `data/test` directory. It uses installed Google Chrome on Linux when available. Otherwise install Playwright Chromium with `npx playwright install chromium`.

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The browser suite covers local sign-up, account separation, synchronization, recovery, repeating goals, timer persistence, notes, preferences and mobile trade entry.

The emerald glass artwork is an original Blender render. The [demo portrait](https://images.unsplash.com/photo-1500648767791-00dcc994a43e) is from Unsplash. Fonts and icons are bundled locally via Fontsource Outfit and Lucide.
