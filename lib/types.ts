export type AttendanceStatus = "present" | "late" | "absent";
export type SessionType = "regular" | "examination";

export type Student = {
  id: string;
  full_name: string;
  student_number: string;
  rfid_uid: string | null;
  section: string;
  created_at: string;
};

export type Session = {
  id: string;
  session_name: string;
  session_type: SessionType;
  subject: string | null;
  room: string | null;
  total_seats: number;
  scheduled_start: string;
  late_cutoff: string;
  attendance_end: string;
  is_active: boolean;
  created_at: string;
};

export type SeatAssignment = {
  id: string;
  session_id: string;
  student_id: string;
  seat_number: number;
};

export type AttendanceLog = {
  id: string;
  session_id: string;
  student_id: string | null;
  rfid_uid: string;
  status: AttendanceStatus;
  tapped_at: string;
  seat_number: number | null;
};

export type AttendanceLogWithStudent = AttendanceLog & {
  students: Pick<Student, "full_name" | "student_number" | "section"> | null;
};

export type Database = {
  public: {
    Tables: {
      students: {
        Row: Student;
        Insert: Omit<Student, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Omit<Student, "id" | "created_at">>;
      };
      sessions: {
        Row: Session;
        Insert: Omit<Session, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Omit<Session, "id" | "created_at">>;
      };
      seat_assignments: {
        Row: SeatAssignment;
        Insert: Omit<SeatAssignment, "id"> & { id?: string };
        Update: Partial<Omit<SeatAssignment, "id">>;
      };
      attendance_logs: {
        Row: AttendanceLog;
        Insert: Omit<AttendanceLog, "id"> & { id?: string };
        Update: Partial<Omit<AttendanceLog, "id">>;
      };
    };
    Functions: {
      finalize_absences: {
        Args: { session_id: string };
        Returns: number;
      };
    };
  };
};
