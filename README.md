# 💰 BlueTrack: Finance Tracker

A full-stack personal finance app to track income and expenses, set monthly budgets and understand where your money goes.

It started as a personal tool and grew into a complete SaaS-style application that friends and future users can rely on to keep their finances under control.

---

## ✨ Features

### Accounts
- Sign up and get signed in straight away, with inline form validation
- Passwords hashed with **Argon2**, **JWT** authentication (1 day)
- Session kept across page reloads, automatic sign-out when the token expires
- Settings page: edit your profile, change your password, delete your account and all its data
- Rate limiting on sign-in and sign-up (10 failed attempts per 15 minutes per visitor)
- **Forgotten password**, two ways:
  - a **recovery key** (`BT-XXXXX-…`) shown once at sign up, to copy or download; it sets a new password without email, is replaced after use, and can be renewed in Settings (only its Argon2 hash is stored)
  - a **reset link by email** through Brevo, valid 30 minutes and usable once (only its SHA-256 is stored); 5 requests per 15 minutes per visitor and one email per account every 2 minutes

### Transactions
- Add, edit, duplicate and delete income and expenses, with an optional note
- Undo right after a delete
- One list grouped by day, with filters (type, period) and search (category, note, amount)
- Periods: this month, last 3 months, this year, all time
- Export to CSV (Excel friendly)
- Press **N** anywhere to add a transaction

### Dashboard
- Balance, income and expenses, with the change compared to the previous period
- Cash flow chart and spending by category
- Recent transactions and budget progress
- **End-of-month forecast**: what should be left on the last day, from what is already spent, the recurring payments still due and your usual everyday spending

### Alerts
- A bell in the sidebar (top bar on phones) lists what deserves a look: a budget at 80% or over, a month heading into the red, a subscription that went up, an unusually big expense, a payment due tomorrow, last month's recap
- Each alert can be dismissed, and links to the right page

### Monthly recap
- One page per month: spent, earned, saved and savings rate compared to the month before
- Where the money went, the categories that went up or down the most, the 5 biggest expenses, subscriptions and a 6-month trend

### Savings goals
- Goals with a target and an optional date ("Holidays, 1 200 € by June"): progress bar and how much to put aside each month to make it
- Put money in or take some out; savings are not counted as spending

### Budgets
- Monthly limit per expense category, with progress bars that turn amber at 80% and red when over
- Overview of the month (spent, left, days left) and the spending that has no budget yet

### Recurring payments
- Subscriptions (Netflix, Spotify…), bills (rent, electricity…) and recurring income (salary…), weekly, monthly or yearly, with an optional end date
- Added to your transactions automatically on each due date: the server checks every hour and when you open the app
- Pause / resume, a 30-day upcoming list and your monthly fixed costs at a glance
- "Repeat" option in the transaction dialog; generated transactions show a ↻ icon
- **Subscriptions found for you**: a merchant paid every month for about the same amount is suggested; one click tracks it and links its past payments

### Bank statement import
- Drop a **CSV or OFX** file exported from your bank: read in the browser, only the imported lines are sent
- Bank labels are cleaned up ("CB CARREFOUR CITY 07/12 X1234" → "Carrefour City") and sorted into categories automatically
- Your corrections are remembered for the next imports (one change applies to every line of the same merchant)
- No duplicates: lines imported before are skipped, and lines already added by hand or by a recurring payment are linked instead of added again
- Columns are detected for most French banks (header lines, `;` or `,`, debit / credit columns) and can be adjusted
- The rules learnt from your choices can be changed or forgotten in Settings

### Installable app
- Add BlueTrack to your phone's home screen or install it on your computer: own icon, full screen, opens instantly (the app is cached; your data always comes from the server)

### Dark mode
- Follows the phone or computer automatically (and changes with it live); a small switch next to Settings (mobile: in the top bar) forces light or dark, and Settings > Appearance goes back to Automatic
- Colors are CSS variables (`frontend/src/index.css`) used by Tailwind, so the whole app changes at once; `public/index.html` applies the theme before the first paint, so there is no white flash

### English and French
- Pick the language from the small language icon (sidebar, mobile header, sign in pages) or in Settings; the choice is kept on the device, and the first visit follows the browser's language
- Dates, months and amounts follow the language (`9 Dec 2026` / `9 déc. 2026`, `€2,100.00` / `2 100,00 €`)
- Texts live in `frontend/src/i18n/fr.json`: the English text is the key, `t("Sign in")` returns the French one, or the English text when there is none. Server error messages are translated the same way. Categories are saved in English and only shown translated
- Emails (password reset) are sent in English

### Feedback
- Built-in form to report a bug or suggest an idea, sent with **EmailJS**

---

## 🛠 Tech stack

| Frontend | Backend | Data |
| --- | --- | --- |
| React 19, React Router | Node.js, Express 5 | MySQL 8 |
| Tailwind CSS, Inter, Lucide icons | JWT, Argon2 | mysql2 |
| Chart.js | express-rate-limit | |
| Axios, EmailJS | | |

```
Frontend (React)  →  REST API (Express)  →  MySQL
```

---

## 🧪 Local setup

### 1. Database (MySQL in Docker)

From the repository root, once `backend/.env` exists (step 2):

```bash
docker run -d --name finance-mysql --restart unless-stopped \
  -p 127.0.0.1:3306:3306 \
  -e MYSQL_RANDOM_ROOT_PASSWORD=yes \
  -e MYSQL_DATABASE=finance -e MYSQL_USER=finance \
  -e MYSQL_PASSWORD="$(grep ^DB_PASS= backend/.env | cut -d= -f2)" \
  -v finance-mysql-data:/var/lib/mysql \
  -v "$PWD/backend/finance.sql":/docker-entrypoint-initdb.d/finance.sql:ro \
  mysql:8.4
```

`backend/finance.sql` creates the tables (`user`, `income`, `expenses`, `budget`), empty: create your own account from the sign-up page.

**Existing database?** The API applies the missing migrations of `backend/migrations/` by itself when it starts (they are listed in a `schema_migrations` table). To apply them by hand instead, run them in order. For example, `001_decimal_notes_budgets.sql` switches amounts to `DECIMAL`, adds notes and creates the `budget` table; `002_recurring.sql` adds recurring payments; `003_bank_import.sql` adds statement imports; `004_goals.sql` adds savings goals.

### 2. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```bash
PORT=5000
CLIENT_URL=http://localhost:3000   # exact origin of the frontend (CORS)

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=finance
DB_PASS=change-me
DB_NAME=finance
DB_SSL=false                       # true for most hosted databases

JWT_SECRET=a-long-random-string    # e.g. openssl rand -hex 32

# Optional: password reset emails (Brevo, free plan 300 emails/day).
# Without them, the "Email link" option answers that email reset is unavailable
# and users reset with their recovery key.
BREVO_API_KEY=xkeysib-...
MAIL_FROM=you@example.com          # a sender address verified in Brevo
MAIL_FROM_NAME=BlueTrack
APP_URL=http://localhost:3000      # optional, link base in emails (default: CLIENT_URL)
```

Run it:

```bash
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```bash
REACT_APP_API_URL=http://localhost:5000

# Optional: feedback form (https://dashboard.emailjs.com)
REACT_APP_EMAILJS_SERVICE_ID=
REACT_APP_EMAILJS_TEMPLATE_ID=
REACT_APP_EMAILJS_PUBLIC_KEY=
```

The feedback form sends `message`, `topic` and `user_email`: use `{{message}}`, `{{topic}}` and `{{user_email}}` in the EmailJS template.

Run it, then open **http://localhost:3000** (not 127.0.0.1, or CORS will block the API):

```bash
npm start
```

---

## 🚀 Deployment notes

- Set `CLIENT_URL` to the deployed frontend URL and `REACT_APP_API_URL` to the deployed API URL.
- Set `DB_SSL=true` if the database provider requires SSL. The certificate is verified (TLS 1.2+), so it must be a publicly trusted one, as TiDB Cloud's is.
- Set `TZ` (e.g. `TZ=Europe/Paris`) on the API server so recurring payments are added on the right day.
- Use a long random value for `JWT_SECRET` (at least 32 characters): the API refuses to start without one.
- Rate limiting keys on `CF-Connecting-IP` when present (Render serves through Cloudflare), otherwise on the client IP (`trust proxy` is 1).
- For password reset emails, set `BREVO_API_KEY` and `MAIL_FROM` (verified in Brevo) on the API server.
- Brevo turns an API key off after 90 days without use: when no email went out for 60 days, the API sends a short check to `MAIL_FROM` (never to users). The date of the last email is kept in the `app_state` table.

---

## 🗺 Roadmap

- Multi-currency support
- Dark mode
- PDF export

---

## 👤 Author

**Yassine Deplanque**, portfolio project focused on full-stack development and SaaS architecture.

⭐ If you like this project, feel free to star the repository.
