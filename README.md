# Sunday Shepherd — Church Class Attendance, Offering & Memory Verses

A mobile-friendly web application for church Sunday school teachers to log in with their username & password and manage only the students assigned to them each Sunday:
- **Teacher Login & Student Assignment** (Teachers sign in to see only their assigned classes & students; Admins can create teacher accounts and assign students)
- **Sunday Attendance** (Present / Absent per student)
- **Offering** (Individual student offering amount & class Sunday total)
- **Memory Verses** (Whether each student said their verse, plus lesson title & verse reference)
- **History & Reports** (Past Sundays summary, attendance %, verse %, offering totals, and CSV export)

Backed by **MySQL** (compatible with **MySQL Workbench**).

---

## 1. Set up MySQL (MySQL Workbench)

1. Open **MySQL Workbench** and connect to your local MySQL server.
2. Create or use the `attendance` schema (`database/schema.sql`), or let the app initialize the schema automatically via **Setup MySQL** in the UI.
3. Update `.env` (or configure directly inside the **Setup MySQL** dialog in the browser):

```env
PORT=3001
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_password_here
MYSQL_DATABASE=attendance
CURRENCY_SYMBOL=$
```

Starter accounts created automatically on database initialization:
- **Teacher (Primary Class):** `rachel` / `teacher123`
- **Teacher (Junior Class):** `thomas` / `teacher123`
- **Admin:** `admin` / `admin123`

---

## 2. Build & Run the Application

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001` in your browser (or `http://<your-PC-IP>:3001` from a mobile device on the same network).
