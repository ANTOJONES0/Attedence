# Sunday Shepherd — Church Class Attendance, Offering & Memory Verses

A mobile-friendly web application for church Sunday school teachers to log in with their username & password and manage only the students assigned to them each Sunday:
- **Teacher Login & One Class per Teacher** (Teachers sign in to see only their assigned class & students; Admins can create teacher accounts, classes, and assign students)
- **Sunday Attendance** (Present / Absent per student)
- **Offering in Rupees (`₹`)** (Individual student offering amount, quick `₹10` / `₹20` / `₹50` chips, and class Sunday total)
- **Memory Verses** (Whether each student said their verse, plus lesson title & verse reference)
- **History & Reports** (Past Sundays summary, attendance %, verse %, offering totals, and CSV export)

Backed by **MySQL** (compatible with **MySQL Workbench** locally and **MySQL on Railway**).

---

## Deploy to Railway.com

1. Push this repository to GitHub (`main` branch).
2. In your **Railway** project canvas, click **+ Create** → **Database** → **Add MySQL**.
3. Open your **Attedence** web service → **Variables** tab → **Add Reference** (or add variables) linking the Railway MySQL service:
   - `MYSQL_URL=${{MySQL.MYSQL_URL}}` *(or `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE`)*
   - `CURRENCY_SYMBOL=₹`
   - `AUTH_SECRET=<any-long-random-string>`
4. Railway will automatically build (`npm run build`) and start (`npm start`), create the MySQL tables on startup, and pass the `/api/ping` healthcheck.
5. Open your Railway public domain URL (from **Settings** → **Networking** → **Generate Domain**) and sign in!

Starter accounts created automatically on database initialization:
- **Teacher (Primary Class):** `rachel` / `teacher123`
- **Teacher (Junior Class):** `thomas` / `teacher123`
- **Admin:** `admin` / `admin123`

---

## Run Locally with MySQL Workbench

1. Update `.env` with your local MySQL Workbench password:

```env
PORT=3001
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD="your_password_here"
MYSQL_DATABASE=attendance
CURRENCY_SYMBOL=₹
```

2. Build & start:
```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001` in your browser.
