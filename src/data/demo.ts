import type {
  AttendanceRecord,
  AttendanceStatus,
  AuditEntry,
  Branch,
  Employee,
  LeaveRequest,
  Role,
  Shift,
  ShiftId,
} from "../types";
import { addDaysISO, pad2, todayISO } from "../lib/ethiopian";

export const FOUNDER = {
  name: "Girma Haile Bunaro",
  city: "Dire Dawa, Ethiopia",
  email: "girmaiclogic2018@gmail.com",
  phone: "+251 0982422266",
};

export const branches: Branch[] = [
  { id: "BR-ADD", name: "Addis Ababa HQ", code: "ADD", lat: 9.03, lon: 38.74 },
  {
    id: "BR-DIR",
    name: "Dire Dawa Dry Port",
    code: "DIR",
    lat: 9.6009,
    lon: 41.8661,
  },
  {
    id: "BR-MOY",
    name: "Moyale Border Post",
    code: "MOY",
    lat: 3.5347,
    lon: 39.057,
  },
  {
    id: "BR-GAL",
    name: "Galafi Border Post",
    code: "GAL",
    lat: 11.7167,
    lon: 41.8333,
  },
  {
    id: "BR-BOL",
    name: "Bole Cargo Terminal",
    code: "BOL",
    lat: 8.9806,
    lon: 38.7996,
  },
];

export const shifts: Shift[] = [
  { id: "morning", start: "06:00", end: "14:00", hours: 8, night: false },
  { id: "night", start: "22:00", end: "06:00", hours: 8, night: true },
  { id: "border24", start: "06:00", end: "18:00", hours: 12, night: false },
  { id: "rotating", start: "08:00", end: "16:00", hours: 8, night: false },
];

export const employees: Employee[] = [
  {
    id: "E-001",
    name: "Alem Tesfaye",
    nameAm: "አለም ተስፋዬ",
    role: "super_admin",
    branchId: "BR-ADD",
    shiftId: "morning",
  },
  {
    id: "E-002",
    name: "Chaltu Bekele",
    nameAm: "ጫልቱ በቀለ",
    role: "hr_director",
    branchId: "BR-ADD",
    shiftId: "morning",
  },
  {
    id: "E-003",
    name: "Mohamed Abdi",
    nameAm: "መሐመድ አብዲ",
    role: "branch_manager",
    branchId: "BR-DIR",
    shiftId: "morning",
  },
  {
    id: "E-004",
    name: "Hirut Wolde",
    nameAm: "ሂሩት ወልዴ",
    role: "line_supervisor",
    branchId: "BR-DIR",
    shiftId: "rotating",
  },
  {
    id: "E-005",
    name: "Dawit Girma",
    nameAm: "ዳዊት ግርማ",
    role: "customs_officer",
    branchId: "BR-DIR",
    shiftId: "morning",
  },
  {
    id: "E-006",
    name: "Fatuma Hassan",
    nameAm: "ፋጡማ ሐሰን",
    role: "customs_officer",
    branchId: "BR-MOY",
    shiftId: "border24",
  },
  {
    id: "E-007",
    name: "Yonas Mekonnen",
    nameAm: "ዮናስ መኮንን",
    role: "branch_manager",
    branchId: "BR-MOY",
    shiftId: "border24",
  },
  {
    id: "E-008",
    name: "Selam Tadesse",
    nameAm: "ሰላም ታደሰ",
    role: "line_supervisor",
    branchId: "BR-GAL",
    shiftId: "night",
  },
  {
    id: "E-009",
    name: "Abdiwali Yusuf",
    nameAm: "አብዲወሊ ዩሱፍ",
    role: "customs_officer",
    branchId: "BR-GAL",
    shiftId: "night",
  },
  {
    id: "E-010",
    name: "Rahel Assefa",
    nameAm: "ራሔል አሰፋ",
    role: "branch_manager",
    branchId: "BR-BOL",
    shiftId: "morning",
  },
  {
    id: "E-011",
    name: "Bereket Solomon",
    nameAm: "በረከት ሰለሞን",
    role: "line_supervisor",
    branchId: "BR-BOL",
    shiftId: "rotating",
  },
  {
    id: "E-012",
    name: "Nasra Ahmed",
    nameAm: "ናስራ አሕመድ",
    role: "customs_officer",
    branchId: "BR-ADD",
    shiftId: "morning",
  },
];

/** The demo persona assumed when a role is selected in the header switcher. */
export const DEMO_PERSONA: Record<Role, string> = {
  super_admin: "E-001",
  hr_director: "E-002",
  branch_manager: "E-003",
  line_supervisor: "E-004",
  customs_officer: "E-005",
};

export function employeeById(id: string): Employee | undefined {
  return employees.find((e) => e.id === id);
}

export function branchById(id: string): Branch | undefined {
  return branches.find((b) => b.id === id);
}

export function shiftById(id: ShiftId): Shift {
  return shifts.find((s) => s.id === id) ?? shifts[0];
}

/* ------------------------------------------------------------------ */
/* Deterministic pseudo-random helpers so the demo dataset is stable.  */
/* ------------------------------------------------------------------ */

function pseudo(a: number, b: number): number {
  let h = (a + 11) * 374761393 + (b + 29) * 668265263;
  h = ((h % 2147483647) * 48271) % 2147483647;
  return Math.abs(h) / 2147483647;
}

function shiftTime(base: string, offsetMin: number): string {
  const [h, m] = base.split(":").map(Number);
  const total = (((h * 60 + m + offsetMin) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function buildRecords(): AttendanceRecord[] {
  const out: AttendanceRecord[] = [];
  const today = todayISO();
  employees.forEach((emp, ei) => {
    const shift = shiftById(emp.shiftId);
    for (let back = 13; back >= 0; back -= 1) {
      const date = addDaysISO(today, -back);
      const id = `R-${emp.id}-${date}`;
      const absentRoll = pseudo(ei, back + 3);
      if (absentRoll < 0.055) {
        out.push({
          id,
          employeeId: emp.id,
          date,
          inAt: null,
          outAt: null,
          status: "absent" as AttendanceStatus,
        });
        continue;
      }
      const roll = pseudo(ei + 41, back);
      const inOffset = roll < 0.27 ? 16 + Math.round(pseudo(ei + 77, back) * 32) : -7 + Math.round(pseudo(ei + 77, back) * 13);
      const inAt = shiftTime(shift.start, inOffset);
      const status: AttendanceStatus = inOffset > 15 ? "late" : "present";
      if (back === 0) {
        out.push({
          id,
          employeeId: emp.id,
          date,
          inAt,
          outAt: null,
          status,
          method: "face",
        });
        continue;
      }
      const otRoll = pseudo(ei + 113, back);
      const outOffset =
        otRoll < 0.24
          ? 28 + Math.round(pseudo(ei + 151, back) * 64)
          : -5 + Math.round(pseudo(ei + 151, back) * 9);
      out.push({
        id,
        employeeId: emp.id,
        date,
        inAt,
        outAt: shiftTime(shift.end, outOffset),
        status: outOffset < -5 ? "early-out" : status,
        method: pseudo(ei + 199, back) > 0.72 ? "qr" : "face",
      });
    }
  });
  return out;
}

export const seedRecords: AttendanceRecord[] = buildRecords();

const hoursAgo = (h: number) =>
  new Date(Date.now() - Math.round(h * 3600 * 1000)).toISOString();

const json = (v: unknown) => JSON.stringify(v, null, 2);

export const seedLeaves: LeaveRequest[] = [
  {
    id: "LV-1041",
    employeeId: "E-006",
    type: "annual",
    from: addDaysISO(todayISO(), 3),
    to: addDaysISO(todayISO(), 7),
    reason: "Family wedding in Hawassa — travel days included.",
    status: "pending",
    submittedAt: hoursAgo(9),
  },
  {
    id: "LV-1042",
    employeeId: "E-009",
    type: "sick",
    from: addDaysISO(todayISO(), 1),
    to: addDaysISO(todayISO(), 2),
    reason: "Malaria treatment follow-up at Galafi clinic.",
    status: "pending",
    submittedAt: hoursAgo(21),
  },
  {
    id: "LV-1043",
    employeeId: "E-011",
    type: "field",
    from: addDaysISO(todayISO(), 5),
    to: addDaysISO(todayISO(), 6),
    reason: "Joint inspection sweep at Bole cargo shed 4.",
    status: "pending",
    submittedAt: hoursAgo(30),
  },
  {
    id: "LV-1044",
    employeeId: "E-012",
    type: "annual",
    from: addDaysISO(todayISO(), 10),
    to: addDaysISO(todayISO(), 12),
    reason: "Annual leave balance — Addis Ababa.",
    status: "pending",
    submittedAt: hoursAgo(38),
  },
  {
    id: "LV-1038",
    employeeId: "E-005",
    type: "parental",
    from: addDaysISO(todayISO(), -6),
    to: addDaysISO(todayISO(), -4),
    reason: "Paternity leave for newborn, Dire Dawa referral hospital.",
    status: "approved",
    submittedAt: hoursAgo(140),
  },
];

export const seedAudit: AuditEntry[] = [
  {
    id: "A-8841",
    at: hoursAgo(0.6),
    actorId: "E-004",
    actorRole: "line_supervisor",
    action: "Check-in (face match 98.2%) for E-005",
    ip: "10.8.12.44",
    device: "fp-8b17c9a2",
    before: null,
    after: json({ employeeId: "E-005", inAt: "06:04", method: "face" }),
  },
  {
    id: "A-8840",
    at: hoursAgo(1.4),
    actorId: "E-004",
    actorRole: "line_supervisor",
    action: "Check-in (QR badge) for E-003",
    ip: "10.8.12.44",
    device: "fp-8b17c9a2",
    before: null,
    after: json({ employeeId: "E-003", inAt: "06:11", method: "qr" }),
  },
  {
    id: "A-8839",
    at: hoursAgo(3.2),
    actorId: "E-002",
    actorRole: "hr_director",
    action: "Approved leave LV-1038 (parental)",
    ip: "10.8.4.19",
    device: "fp-2c90aa71",
    before: json({ status: "pending" }),
    after: json({ status: "approved" }),
  },
  {
    id: "A-8838",
    at: hoursAgo(6.5),
    actorId: "E-001",
    actorRole: "super_admin",
    action: "Assign shift night to E-009",
    ip: "10.8.4.2",
    device: "fp-77de4410",
    before: json({ shiftId: "border24" }),
    after: json({ shiftId: "night" }),
  },
  {
    id: "A-8837",
    at: hoursAgo(11),
    actorId: "E-007",
    actorRole: "branch_manager",
    action: "Export CSV of attendance ledger",
    ip: "10.8.31.7",
    device: "fp-1a55b3ce",
    before: null,
    after: json({ format: "csv", branch: "BR-MOY" }),
  },
  {
    id: "A-8836",
    at: hoursAgo(19.5),
    actorId: "E-010",
    actorRole: "branch_manager",
    action: "Queued offline check-in for E-011",
    ip: "10.8.22.61",
    device: "fp-90ee2b17",
    before: json({ queued: 0 }),
    after: json({ queued: 1 }),
  },
  {
    id: "A-8835",
    at: hoursAgo(24.2),
    actorId: "E-002",
    actorRole: "hr_director",
    action: "Rejected leave LV-1036 (insufficient balance)",
    ip: "10.8.4.19",
    device: "fp-2c90aa71",
    before: json({ status: "pending" }),
    after: json({ status: "rejected" }),
  },
  {
    id: "A-8834",
    at: hoursAgo(33),
    actorId: "E-001",
    actorRole: "super_admin",
    action: "Role switched to branch_manager",
    ip: "10.8.4.2",
    device: "fp-77de4410",
    before: json({ role: "super_admin" }),
    after: json({ role: "branch_manager", persona: "E-003" }),
  },
];

/** Relative punctuality streaks used by the dashboard leaderboard. */
export const seedStreaks: Record<string, number> = {
  "E-001": 12,
  "E-002": 7,
  "E-003": 4,
  "E-004": 9,
  "E-005": 3,
  "E-006": 6,
  "E-007": 11,
  "E-008": 5,
  "E-009": 2,
  "E-010": 8,
  "E-011": 1,
  "E-012": 10,
};