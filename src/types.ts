export type Lang = "am" | "en" | "om" | "so" | "wal";

export type CalendarMode = "eth" | "greg";

export type Role =
  | "super_admin"
  | "hr_director"
  | "branch_manager"
  | "line_supervisor"
  | "customs_officer";

export type ShiftId = "morning" | "night" | "border24" | "rotating";

export type AttendanceStatus =
  | "present"
  | "late"
  | "absent"
  | "leave"
  | "early-out";

export type LeaveType = "annual" | "sick" | "parental" | "field";

export type LeaveStatus = "pending" | "approved" | "rejected";

export type CheckMethod = "face" | "qr";

export type TabId = "dashboard" | "checkin" | "roster" | "leave" | "audit";

export interface Branch {
  id: string;
  name: string;
  code: string;
  lat: number;
  lon: number;
}

export interface Employee {
  id: string;
  name: string;
  nameAm: string;
  role: Role;
  branchId: string;
  shiftId: ShiftId;
}

export interface Shift {
  id: ShiftId;
  start: string;
  end: string;
  hours: number;
  night: boolean;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  inAt: string | null;
  outAt: string | null;
  status: AttendanceStatus;
  method?: CheckMethod;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actorId: string;
  actorRole: Role;
  action: string;
  ip: string;
  device: string;
  before: string | null;
  after: string | null;
}

export interface QueuedCheckIn {
  id: string;
  employeeId: string;
  branchId: string;
  inAt: string;
  method: CheckMethod;
  /** ISO date the scan was taken — keeps offline replays on the original day. */
  date?: string;
}

export type QueuedItem =
  | ({ kind: "checkin" } & QueuedCheckIn)
  | {
      kind: "shift";
      id: string;
      employeeId: string;
      shiftId: ShiftId;
      queuedAt: string;
    };

export interface Computed {
  regular: number;
  lateMin: number;
  earlyMin: number;
  otDay: number;
  otNight: number;
  ot: number;
}

export interface GamsState {
  lang: Lang;
  calendar: CalendarMode;
  role: Role;
  currentEmployeeId: string;
  offline: boolean;
  employees: Employee[];
  records: AttendanceRecord[];
  leaves: LeaveRequest[];
  audit: AuditEntry[];
  queue: QueuedItem[];
}