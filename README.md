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
- Rate limiting on sign-in and sign-up (10 failed attempts per 15 minutes)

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

### Budgets
- Monthly limit per expense category, with progress bars that turn amber at 80% and red when over
- Overview of the month (spent, left, days left) and the spending that has no budget yet

### Recurring payments
- Subscriptions (Netflix, Spotify…), bills (rent, electricity…) and recurring income (salary…), weekly, monthly or yearly, with an optional end date
- Added to your transactions automatically on each due date: the server checks every hour and when you open the app
- Pause / resume, a 30-day upcoming list and your monthly fixed costs at a glance
- "Repeat" option in the transaction dialog; generated transactions show a ↻ icon

### Bank statement import
- Drop a **CSV or OFX** file exported from your bank: read in the browser, only the imported lines are sent
- Bank labels are cleaned up ("CB CARREFOUR CITY 07/12 X1234" → "Carrefour City") and sorted into categories automatically
- Your corrections are remembered for the next imports (one change applies to every line of the same merchant)
- No duplicates: lines imported before are skipped, and lines already added by hand or by a recurring payment are linked instead of added again
- Columns are detected for most French banks (header lines, `;` or `,`, debit / credit columns) and can be adjusted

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

`backend/finance.sql` creates the tables (`user`, `income`, `expenses`, `budget`) with a few sample rows.

**Existing database?** Apply the migrations in `backend/migrations/` in order. For example, `001_decimal_notes_budgets.sql` switches amounts to `DECIMAL`, adds notes and creates the `budget` table; `002_recurring.sql` adds recurring payments; `003_bank_import.sql` adds statement imports.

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
SESSION_SECRET=a-long-random-string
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
- Set `DB_SSL=true` if the database provider requires SSL.
- Set `TZ` (e.g. `TZ=Europe/Paris`) on the API server so recurring payments are added on the right day.
- Use long random values for `JWT_SECRET` and `SESSION_SECRET`.
- `app.set("trust proxy", 1)` is enabled so rate limiting sees the real client IP behind one proxy.

---

## 🗺 Roadmap

- Recurring transactions
- Multi-currency support
- Dark mode
- PDF export

---

## 👤 Author

**Yassine Deplanque**, portfolio project focused on full-stack development and SaaS architecture.

⭐ If you like this project, feel free to star the repository.
