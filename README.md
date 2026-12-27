# Tea Shop Daily Management System

A simple, bilingual (**English & తెలుగు**) daily accounting web app built for small tea shop owners using **React**, **Django + Django REST Framework**, and **SQLite**.

## Features
1. **Dashboard** — View token machine sales, cash collections, UPI collections, expenses, worker wages, collection difference, and **Estimated Remaining Amount** (`Collections − Expenses − Wages`) for any date.
2. **Daily Expenses** — Add, edit, and delete multiple entries per day with common categories (Milk, Tea Powder, Sugar, Other Supplies, Miscellaneous), search, category filter, and automatic daily totals.
3. **Sales & Collections** — Record token machine sales alongside separate Cash and UPI inputs. Automatically prevents duplicate daily entries, calculates total collections and differences, and displays neutral reminders (never assumes a difference means missing money).
4. **Worker Wages** — Manage worker details (add, edit, deactivate while preserving history), record individual daily wage payments with default-wage quick-fill, view full individual payment histories, and edit/delete records.
5. **Reports & History** — Daily, Weekly (Mon–Sun), and Monthly summaries, expense category breakdown, worker-wise wage history, and visual Sales vs Collections comparison chart. Print-friendly layout.
6. **Settings & Backup** — Customize shop name and default language, switch instantly between **English** and **తెలుగు**, and download backups as **SQLite (`.sqlite3`)**, **JSON (`.json`)**, or **CSV** (Expenses, Sales, Wages).

## Project Structure
```
DataManagementSystem/
├── backend/       # Django 6 + DRF + SQLite REST API
├── frontend/      # React 18 + Vite + Recharts UI
├── start.ps1      # One-click startup script for Windows
└── README.md
```

## Quick Start (Windows)

### Option 1: One-click script
```powershell
.\start.ps1
```

### Option 2: Run manually in two terminals

**Terminal 1 — Backend (Django API on port 8000):**
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_sample_data   # optional initial sample data
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

**Terminal 2 — Frontend (React app on port 5173):**
```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173/** in your browser (or access from a tablet/phone on the same Wi-Fi network using Vite's `--host` flag).

## Notes on Financial Calculations
- **Total Collections** = Cash Collected + UPI Collected
- **Collection Difference** = Total Collections − Token Machine Sales
  - A difference is highlighted neutrally and does **not** automatically mean money is missing.
- **Estimated Remaining Amount** = Total Collections − Total Expenses − Total Wages
  - This represents a daily cash/UPI balance estimate, **not** final accounting profit.
- All records are persisted in `backend/db.sqlite3`. Editing or deleting any past record immediately recalculates dashboard totals and reports.

## Running Backend Tests
```powershell
cd backend
.\.venv\Scripts\python.exe manage.py test shop
```
