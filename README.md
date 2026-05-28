# TapIn Web App

TapIn is a Next.js 14 admin/faculty dashboard for an ESP32 RFID classroom attendance and seat assignment system. Faculty can register students, create active class or exam sessions, assign seats, monitor RFID taps in real time, finalize absences, and export attendance logs.

## Stack

- Next.js 14 App Router
- TypeScript
- Tailwind CSS
- Supabase PostgreSQL, Auth, Realtime, and RPC
- react-hot-toast
- Vercel-ready deployment

## Project Structure

```txt
app/
  dashboard/page.tsx
  login/page.tsx
  students/page.tsx
  sessions/page.tsx
  sessions/new/page.tsx
  sessions/[id]/page.tsx
components/
  AppShell.tsx
  AttendanceFeed.tsx
  AuthGuard.tsx
  EmptyState.tsx
  StatusBadge.tsx
lib/
  supabase.ts
  types.ts
  utils.ts
supabase/migrations/
  001_init.sql
ESP32_INTEGRATION.md
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a Supabase project.

3. Run the migration in Supabase SQL Editor or with the Supabase CLI:

```bash
supabase db push
```

4. Enable Realtime for `attendance_logs` in Supabase:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE attendance_logs;
```

5. Create a faculty/admin user in Supabase Auth using email and password.

6. Copy the environment example:

```bash
cp .env.local.example .env.local
```

7. Fill in:

```txt
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

8. Start development:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Database Notes

The migration creates:

- `students`
- `sessions`
- `seat_assignments`
- `attendance_logs`
- `finalize_absences(session_id UUID)`
- RLS policies for authenticated faculty/admin access
- anon policies needed by the ESP32
- a trigger and partial unique index to ensure only one active session at a time
- a trigger that derives attendance status and seat number for inserted logs

## Usage Flow

1. Sign in at `/login`.
2. Add students at `/students` or import CSV with `full_name,student_number,section`.
3. Create a session at `/sessions/new`.
4. Assign seats manually or randomize them.
5. Keep the session active while the ESP32 posts RFID taps.
6. Monitor live attendance at `/dashboard` or `/sessions/[id]`.
7. End the session to call `finalize_absences(session_id)` and mark students with no tap as absent.
8. Export filtered attendance logs from the session detail page.

## CSV Import Format

```csv
full_name,student_number,section
Juan Dela Cruz,2022-00001-MN-0,4-1
Maria Santos,2022-00002-MN-0,4-1
```

## Deployment to Vercel

1. Push the project to GitHub.
2. Import it in Vercel.
3. Add these environment variables in Vercel Project Settings:

```txt
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

4. Deploy.

## ESP32

See [ESP32_INTEGRATION.md](./ESP32_INTEGRATION.md) for REST endpoints, headers, and request bodies.
