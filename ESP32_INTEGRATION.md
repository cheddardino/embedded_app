# TapIn ESP32 Integration

The ESP32 communicates with Supabase through the REST API. Use the project URL and anon key from Supabase:

```txt
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
```

## Required Headers

Send these headers with every REST request:

```http
apikey: SUPABASE_ANON_KEY
Authorization: Bearer SUPABASE_ANON_KEY
Content-Type: application/json
Prefer: return=representation
```

For `GET` requests, `Content-Type` is optional but safe to include.

## 1. Query the Active Session

```http
GET {SUPABASE_URL}/rest/v1/sessions?is_active=eq.true&select=*
```

Expected response is an array. TapIn should use the first item if present.

Important fields:

- `id`
- `late_cutoff`
- `attendance_end`
- `total_seats`
- `session_name`

## 2. Resolve RFID UID to Student

After reading a card UID from the MFRC522 module:

```http
GET {SUPABASE_URL}/rest/v1/students?rfid_uid=eq.{uid}&select=id,full_name,student_number
```

If the response array is empty, reject the card and show invalid-card feedback on the device.

## 3. Fetch Seat Assignment

After the ESP32 has both `session_id` and `student_id`:

```http
GET {SUPABASE_URL}/rest/v1/seat_assignments?session_id=eq.{session_id}&student_id=eq.{student_id}&select=seat_number
```

If the response has no row, the student is valid but has no assigned seat for that session.

## 4. Insert Attendance Log

```http
POST {SUPABASE_URL}/rest/v1/attendance_logs
```

Recommended body:

```json
{
  "session_id": "SESSION_UUID",
  "student_id": "STUDENT_UUID",
  "rfid_uid": "RFID_UID",
  "status": "present",
  "tapped_at": "2026-05-28T08:05:00+08:00",
  "seat_number": 12
}
```

The database trigger recalculates `status` as `present` or `late` using the session `late_cutoff`. It also fills `student_id` and `seat_number` when possible, but sending them from the ESP32 keeps the request explicit.

## 5. Recommended Tap Flow

1. Read RFID UID.
2. Query active session.
3. Resolve `rfid_uid` to `student_id`.
4. Query seat assignment.
5. Insert attendance log.
6. Display student name, attendance status, and seat number on the LCD.

## Notes

- Use NTP on the ESP32 so `tapped_at` is accurate.
- Use ISO 8601 timestamps with timezone, such as `2026-05-28T08:05:00+08:00`.
- The Supabase migration enables anon `SELECT` access needed by the device and anon `INSERT` access for `attendance_logs`.
- Faculty/admin users should use authenticated Supabase Auth sessions through the web app.
