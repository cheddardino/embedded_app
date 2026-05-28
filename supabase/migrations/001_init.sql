CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  student_number TEXT UNIQUE NOT NULL,
  rfid_uid TEXT UNIQUE,
  section TEXT NOT NULL DEFAULT '4-1',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_name TEXT NOT NULL,
  session_type TEXT CHECK (session_type IN ('regular', 'examination')) NOT NULL,
  subject TEXT,
  room TEXT,
  total_seats INT NOT NULL CHECK (total_seats > 0),
  scheduled_start TIMESTAMPTZ NOT NULL,
  late_cutoff TIMESTAMPTZ NOT NULL,
  attendance_end TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT valid_attendance_window CHECK (scheduled_start < late_cutoff AND late_cutoff < attendance_end)
);

CREATE TABLE seat_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  seat_number INT NOT NULL CHECK (seat_number > 0),
  UNIQUE(session_id, student_id),
  UNIQUE(session_id, seat_number)
);

CREATE TABLE attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id),
  rfid_uid TEXT NOT NULL,
  status TEXT CHECK (status IN ('present', 'late', 'absent')) NOT NULL DEFAULT 'present',
  tapped_at TIMESTAMPTZ NOT NULL,
  seat_number INT
);

CREATE UNIQUE INDEX only_one_active_session ON sessions (is_active) WHERE is_active = true;
CREATE UNIQUE INDEX one_attendance_log_per_student_session ON attendance_logs (session_id, student_id) WHERE student_id IS NOT NULL;

CREATE OR REPLACE FUNCTION deactivate_other_active_sessions()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_active = true THEN
    UPDATE sessions
    SET is_active = false
    WHERE is_active = true
      AND id <> NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_single_active_session
BEFORE INSERT OR UPDATE OF is_active ON sessions
FOR EACH ROW
WHEN (NEW.is_active = true)
EXECUTE FUNCTION deactivate_other_active_sessions();

CREATE OR REPLACE FUNCTION set_attendance_defaults()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  active_session sessions%ROWTYPE;
  assigned_seat INT;
BEGIN
  SELECT *
  INTO active_session
  FROM sessions
  WHERE id = NEW.session_id;

  IF active_session.id IS NULL THEN
    RAISE EXCEPTION 'Session % does not exist', NEW.session_id;
  END IF;

  IF NEW.tapped_at IS NULL THEN
    NEW.tapped_at = now();
  END IF;

  IF NEW.status <> 'absent' THEN
    IF NEW.tapped_at > active_session.late_cutoff THEN
      NEW.status = 'late';
    ELSE
      NEW.status = 'present';
    END IF;
  END IF;

  IF NEW.student_id IS NULL THEN
    SELECT id
    INTO NEW.student_id
    FROM students
    WHERE rfid_uid = NEW.rfid_uid;
  END IF;

  IF NEW.seat_number IS NULL AND NEW.student_id IS NOT NULL THEN
    SELECT seat_number
    INTO assigned_seat
    FROM seat_assignments
    WHERE session_id = NEW.session_id
      AND student_id = NEW.student_id;

    NEW.seat_number = assigned_seat;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER attendance_defaults_before_insert
BEFORE INSERT ON attendance_logs
FOR EACH ROW
EXECUTE FUNCTION set_attendance_defaults();

CREATE OR REPLACE FUNCTION finalize_absences(session_id UUID)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_session sessions%ROWTYPE;
  inserted_count INT;
BEGIN
  SELECT *
  INTO target_session
  FROM sessions
  WHERE id = $1;

  IF target_session.id IS NULL THEN
    RAISE EXCEPTION 'Session % does not exist', $1;
  END IF;

  IF now() < target_session.attendance_end THEN
    RAISE EXCEPTION 'Attendance cannot be finalized before %', target_session.attendance_end;
  END IF;

  INSERT INTO attendance_logs (session_id, student_id, rfid_uid, status, tapped_at, seat_number)
  SELECT
    target_session.id,
    s.id,
    COALESCE(s.rfid_uid, 'UNREGISTERED:' || s.id::TEXT),
    'absent',
    target_session.attendance_end,
    sa.seat_number
  FROM students s
  LEFT JOIN seat_assignments sa
    ON sa.session_id = target_session.id
   AND sa.student_id = s.id
  WHERE NOT EXISTS (
    SELECT 1
    FROM attendance_logs al
    WHERE al.session_id = target_session.id
      AND al.student_id = s.id
  );

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;

ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE seat_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage students"
ON students
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "ESP32 can read students by anon key"
ON students
FOR SELECT
TO anon
USING (true);

CREATE POLICY "ESP32 can insert students for card registration"
ON students
FOR INSERT
TO anon
WITH CHECK (true);

CREATE POLICY "Authenticated users can manage sessions"
ON sessions
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "ESP32 can read active sessions"
ON sessions
FOR SELECT
TO anon
USING (is_active = true);

CREATE POLICY "Authenticated users can manage seat assignments"
ON seat_assignments
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "ESP32 can read seat assignments"
ON seat_assignments
FOR SELECT
TO anon
USING (true);

CREATE POLICY "Authenticated users can manage attendance logs"
ON attendance_logs
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "ESP32 can insert attendance logs"
ON attendance_logs
FOR INSERT
TO anon
WITH CHECK (true);

CREATE POLICY "ESP32 can read attendance logs"
ON attendance_logs
FOR SELECT
TO anon
USING (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT ON students TO anon;
GRANT SELECT ON sessions TO anon;
GRANT SELECT ON seat_assignments TO anon;
GRANT SELECT, INSERT ON attendance_logs TO anon;
GRANT ALL ON students, sessions, seat_assignments, attendance_logs TO authenticated;
GRANT EXECUTE ON FUNCTION finalize_absences(UUID) TO authenticated;
