# StudyShare backend setup

This folder contains the Node.js/Express API for the Student Notes Sharing System.

## 1. Configure MySQL in Workbench

1. Open MySQL Workbench and connect to the local server that uses port `3307`.
2. Open `backend/schema.sql`.
3. Run the complete script.
4. The script creates the `studyshare` database and tables for admins, students, notes, and activities.
5. It also creates the demo administrator:
   - Admin ID: `ADM001`
   - Email: `admin@demo.com`
   - Password: `admin123`

If Workbench asks for a password, use the password for the MySQL account configured in your local server. The schema only creates the application database; it does not change the MySQL account password.

## 2. Create the backend environment file

In PowerShell:

```powershell
Set-Location ".\backend"
Copy-Item .env.example .env
code .env
```

Set these values in `.env`:

```env
PORT=3000
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3307
MYSQL_USER=root
MYSQL_PASSWORD=YOUR_MYSQL_PASSWORD
MYSQL_DATABASE=studyshare
JWT_SECRET=use-a-long-random-secret-here
UPLOAD_DIR=uploads
```

Do not commit `.env`. It is already ignored by `.gitignore`.

## 3. Install and start the API

```powershell
Set-Location ".\backend"
npm install
npm run dev
```

Expected output:

```text
StudyShare backend running at http://localhost:3000
```

Check the connection in a browser or PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Expected response:

```json
{"status":"ok","database":"connected"}
```

The backend also serves the existing frontend at `http://localhost:3000/Index.html`.

## 4. API endpoints

### Authentication

- `POST /api/auth/register` creates a student.
- `POST /api/auth/login` accepts `{ "role": "student", "email": "...", "password": "..." }` or admin `{ "role": "admin", "identifier": "ADM001", "password": "..." }`.
- `GET /api/auth/me` returns the current user. Send `Authorization: Bearer TOKEN`.

### Notes

- `GET /api/notes` lists approved notes.
- `GET /api/notes?search=database&subject=Database%20Management` filters notes.
- `GET /api/notes?mine=true` lists the logged-in student's notes.
- `POST /api/notes` uploads a multipart form with fields `title`, `subject`, `semester`, `description`, and file field `file`.
- `GET /api/notes/:id/download` downloads a note and increments its download count.
- `DELETE /api/notes/:id` deletes an own note or an admin-selected note.

### Dashboard

- `GET /api/dashboard/stats` returns note, student, and subject counts.
- `GET /api/dashboard/activities` returns recent activity records for authenticated users.

## 5. Connect the existing HTML frontend

The current pages use `localStorage` in `Script.js`. Replace those calls one workflow at a time with `fetch` calls to `http://localhost:3000/api`.

Student login example:

```js
const response = await fetch('http://localhost:3000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ role: 'student', email, password })
});
const data = await response.json();
if (!response.ok) throw new Error(data.message);
localStorage.setItem('studyshareToken', data.token);
localStorage.setItem('currentUser', JSON.stringify(data.user));
```

Authenticated request helper:

```js
function apiFetch(url, options = {}) {
  const token = localStorage.getItem('studyshareToken');
  return fetch('http://localhost:3000/api' + url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  });
}
```

Upload example:

```js
const formData = new FormData();
formData.append('title', title);
formData.append('subject', subject);
formData.append('semester', semester);
formData.append('description', description);
formData.append('file', file);

const response = await apiFetch('/notes', { method: 'POST', body: formData });
```

Do not set `Content-Type` manually for `FormData`; the browser adds the multipart boundary.

## Troubleshooting

- `ECONNREFUSED`: confirm MySQL is running and the server port is `3307`.
- `ER_ACCESS_DENIED_ERROR`: the `MYSQL_USER` or `MYSQL_PASSWORD` in `.env` is wrong.
- `Unknown database 'studyshare'`: run `schema.sql` in Workbench first.
- `EADDRINUSE: 3000`: change `PORT` in `.env` and use the new URL.
