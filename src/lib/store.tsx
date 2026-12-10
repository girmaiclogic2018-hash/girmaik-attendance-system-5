import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import type {
  AttendanceRecord,
  AttendanceStatus,
  AuditEntry,
  CalendarMode,
  CheckMethod,
  Computed,
  Employee,
  GamsState,
  Lang,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  QueuedCheckIn,
  QueuedItem,
  Role,
  Shift,
  ShiftId,
} from "../types";
import {
  branches,
  DEMO_PERSONA,
  employees as seedEmployees,
  seedAudit,
  seedLeaves,
  seedRecords,
  shifts,
} from "../data/demo";
import { datesBetween, todayISO } from "./ethiopian";
import { tr } from "../i18n";

// v2: earlier builds persisted stale demo data; bumping forces one clean rehydrate.
const STORAGE_KEY = "gams-state-v2";
export const GRACE_MIN = 15;

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function toHHMM(total: number): string {
  const m = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h < 10 ? "0" : ""}${h}:${m % 60 < 10 ? "0" : ""}${m % 60}`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function shiftOf(state: GamsState, employeeId: string): Shift {
  const emp = state.employees.find((e) => e.id === employeeId);
  return shifts.find((s) => s.id === emp?.shiftId) ?? shifts[0];
}

/** Pay & punctuality math for one attendance record against its shift. */
export function computeDay(
  rec: AttendanceRecord | undefined,
  shift: Shift,
): Computed {
  const empty: Computed = {
    regular: 0,
    lateMin: 0,
    earlyMin: 0,
    otDay: 0,
    otNight: 0,
    ot: 0,
  };
  if (!rec || !rec.inAt) return empty;

  const startMin = toMin(shift.start);
  const endMin = toMin(shift.end);
  const endAdj = endMin <= startMin ? endMin + 1440 : endMin;

  let inAdj = toMin(rec.inAt);
  if (inAdj < startMin - 300) inAdj += 1440;

  const lateMin = Math.max(0, inAdj - startMin - GRACE_MIN);

  let workedMin = 0;
  let earlyMin = 0;
  if (rec.outAt) {
    let outAdj = toMin(rec.outAt);
    if (outAdj < inAdj) outAdj += 1440;
    earlyMin = Math.max(0, endAdj - outAdj);
    workedMin = Math.max(0, outAdj - inAdj);
  }

  const shiftMin = shift.hours * 60;
  const regular = Math.min(workedMin, shiftMin) / 60;
  const otMin = Math.max(0, workedMin - shiftMin);
  const otDay = shift.night ? 0 : otMin / 60;
  const otNight = shift.night ? otMin / 60 : 0;

  return {
    regular: round1(regular),
    lateMin,
    earlyMin,
    otDay: round1(otDay),
    otNight: round1(otNight),
    ot: round1(otDay * 1.5 + otNight * 2),
  };
}

/* ------------------------------------------------------------------ */

let cachedFingerprint: string | null = null;

export function deviceFingerprint(): string {
  if (cachedFingerprint) return cachedFingerprint;
  const raw =
    typeof navigator === "undefined"
      ? "server"
      : `${navigator.userAgent}|${navigator.language}|${window.screen?.width ?? 0}`;
  let h = 0;
  for (let i = 0; i < raw.length; i += 1) {
    h = (h * 33 + raw.charCodeAt(i)) | 0;
  }
  cachedFingerprint = `fp-${Math.abs(h).toString(16).padStart(8, "0").slice(0, 8)}`;
  return cachedFingerprint;
}

function ipFor(seed: string): string {
  let h = 7;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  const a = (Math.abs(h) % 40) + 10;
  const b = (Math.abs(h >> 6) % 200) + 20;
  return `10.8.${a}.${b}`;
}

function download(filename: string, content: string, mime: string) {
  // UTF-8 BOM keeps Ge'ez / Afaan Oromoo glyphs readable in Excel & Sheets.
  const payload = mime === "text/csv" ? `﻿${content}` : content;
  const blob = new Blob([payload], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** RFC-4180 safe cell: always quoted, inner quotes doubled. */
function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

function buildInitial(): GamsState {
  return {
    lang: "en",
    calendar: "eth",
    role: "super_admin",
    currentEmployeeId: DEMO_PERSONA.super_admin,
    offline: false,
    employees: seedEmployees,
    records: seedRecords,
    leaves: seedLeaves,
    audit: seedAudit,
    queue: [],
  };
}

function hydrate(): GamsState {
  if (typeof window === "undefined") return buildInitial();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitial();
    const parsed = JSON.parse(raw) as Partial<GamsState>;
    const base = buildInitial();
    return {
      ...base,
      ...parsed,
      employees:
        parsed.employees && parsed.employees.length
          ? parsed.employees
          : base.employees,
      records: parsed.records && parsed.records.length ? parsed.records : base.records,
      leaves: parsed.leaves ?? base.leaves,
      audit: parsed.audit ?? base.audit,
      queue: (parsed.queue ?? []).map((raw) => {
        const item = raw as unknown as QueuedCheckIn & { kind?: string };
        if (item.kind === "shift") return raw as QueuedItem;
        return { ...item, kind: "checkin" } as QueuedItem;
      }),
    };
  } catch {
    return buildInitial();
  }
}

interface AuditInput {
  action: string;
  before?: unknown;
  after?: unknown;
  actorId?: string;
}

export interface GamsApi extends GamsState {
  t: (key: string) => string;
  setLang: (lang: Lang) => void;
  setCalendar: (mode: CalendarMode) => void;
  setRole: (role: Role) => void;
  setOffline: (value: boolean) => void;
  assignShift: (employeeId: string, shiftId: ShiftId) => void;
  checkIn: (employeeId: string, branchId: string, method: CheckMethod) => void;
  checkOut: (employeeId: string) => void;
  requestLeave: (input: {
    employeeId: string;
    type: LeaveType;
    from: string;
    to: string;
    reason: string;
  }) => void;
  decideLeave: (id: string, decision: LeaveStatus) => void;
  flushQueue: () => void;
  exportData: (format: "json" | "csv", branchFilter?: string) => void;
  exportAudit: (format: "json" | "csv") => void;
  reportSecurityViolation: (detail: string) => void;
  shiftFor: (employeeId: string) => Shift;
  branchName: (branchId: string) => string;
}

const GamsContext = createContext<GamsApi | null>(null);

function applyCheckIn(
  state: GamsState,
  employeeId: string,
  at: string,
  method: CheckMethod,
  date: string = todayISO(),
): GamsState {
  const shift = shiftOf(state, employeeId);
  let inAdj = toMin(at);
  if (inAdj < toMin(shift.start) - 300) inAdj += 1440;
  const status: AttendanceStatus =
    inAdj - toMin(shift.start) > GRACE_MIN ? "late" : "present";
  const idx = state.records.findIndex(
    (r) => r.employeeId === employeeId && r.date === date,
  );
  const existing = idx >= 0 ? state.records[idx] : undefined;
  const next: AttendanceRecord = {
    id: `R-${employeeId}-${date}`,
    employeeId,
    date,
    inAt: at,
    // A second scan on the same day must never erase a completed checkout / OT.
    outAt: existing?.outAt ?? null,
    status: existing?.outAt ? existing.status : status,
    method,
  };
  const records =
    idx >= 0
      ? state.records.map((r, i) => (i === idx ? { ...r, ...next } : r))
      : [...state.records, next];
  return { ...state, records };
}

export function GamsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GamsState>(hydrate);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked — the demo keeps running in memory */
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.lang = state.lang;
  }, [state.lang]);

  const mutate = useCallback(
    (fn: (s: GamsState) => GamsState, entry?: AuditInput) => {
      setState((prev) => {
        const next = fn(prev);
        if (!entry) return next;
        const record: AuditEntry = {
          id: `A-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          at: new Date().toISOString(),
          actorId: entry.actorId ?? prev.currentEmployeeId,
          actorRole: prev.role,
          action: entry.action,
          ip: ipFor(`${prev.currentEmployeeId}:${entry.action}`),
          device: deviceFingerprint(),
          before: entry.before === undefined ? null : JSON.stringify(entry.before, null, 2),
          after: entry.after === undefined ? null : JSON.stringify(entry.after, null, 2),
        };
        return { ...next, audit: [record, ...next.audit] };
      });
    },
    [],
  );

  const t = useCallback((key: string) => tr(state.lang, key), [state.lang]);

  const setLang = useCallback(
    (lang: Lang) => {
      mutate((s) => ({ ...s, lang }), {
        action: `Interface language set to ${lang}`,
        before: { lang: state.lang },
        after: { lang },
      });
    },
    [mutate, state.lang],
  );

  const setCalendar = useCallback(
    (calendar: CalendarMode) => {
      mutate((s) => ({ ...s, calendar }), {
        action: `Calendar switched to ${calendar}`,
        before: { calendar: state.calendar },
        after: { calendar },
      });
    },
    [mutate, state.calendar],
  );

  const setRole = useCallback(
    (role: Role) => {
      mutate(
        (s) => ({ ...s, role, currentEmployeeId: DEMO_PERSONA[role] }),
        {
          action: `Role switched to ${role}`,
          before: { role: state.role, persona: state.currentEmployeeId },
          after: { role, persona: DEMO_PERSONA[role] },
        },
      );
    },
    [mutate, state.role, state.currentEmployeeId],
  );

  const setOffline = useCallback(
    (offline: boolean) => {
      const queuedCount = state.queue.length;
      mutate(
        (s) => {
          if (offline) return { ...s, offline: true };
          let next: GamsState = { ...s, offline: false };
          for (const item of s.queue) {
            if (item.kind === "shift") {
              next = {
                ...next,
                employees: next.employees.map((e) =>
                  e.id === item.employeeId ? { ...e, shiftId: item.shiftId } : e,
                ),
              };
            } else {
              next = applyCheckIn(
                next,
                item.employeeId,
                item.inAt,
                item.method,
                item.date,
              );
            }
          }
          return { ...next, queue: [] };
        },
        {
          action: offline
            ? "Network lost — offline queue enabled"
            : `Network restored — SYNC_RECONCILIATION: merged ${queuedCount} queued record(s)`,
          after: { offline },
        },
      );
    },
    [mutate, state.queue.length],
  );

  const assignShift = useCallback(
    (employeeId: string, shiftId: ShiftId) => {
      const before = state.employees.find((e) => e.id === employeeId)?.shiftId;
      if (state.offline) {
        const queued: QueuedItem = {
          kind: "shift",
          id: `Q-${Date.now()}`,
          employeeId,
          shiftId,
          queuedAt: new Date().toISOString(),
        };
        mutate((s) => ({ ...s, queue: [...s.queue, queued] }), {
          action: `Queued offline shift update for ${employeeId}`,
          before: { shiftId: before ?? null },
          after: { shiftId, queued: state.queue.length + 1 },
        });
        return;
      }
      mutate(
        (s) => ({
          ...s,
          employees: s.employees.map((e) =>
            e.id === employeeId ? { ...e, shiftId } : e,
          ),
        }),
        {
          action: `Assign shift ${shiftId} to ${employeeId}`,
          before: { shiftId: before ?? null },
          after: { shiftId },
        },
      );
    },
    [mutate, state.employees, state.offline, state.queue.length],
  );

  const checkIn = useCallback(
    (employeeId: string, branchId: string, method: CheckMethod) => {
      const now = new Date();
      const at = toHHMM(now.getHours() * 60 + now.getMinutes());
      if (state.offline) {
        const queued: QueuedItem = {
          kind: "checkin",
          id: `Q-${Date.now()}`,
          employeeId,
          branchId,
          inAt: at,
          method,
          // Captured at queue time so the replay lands on the original day.
          date: todayISO(),
        };
        mutate((s) => ({ ...s, queue: [...s.queue, queued] }), {
          action: `Queued offline check-in for ${employeeId}`,
          before: { queued: state.queue.length },
          after: { queued: state.queue.length + 1, entry: queued },
        });
        return;
      }
      mutate((s) => applyCheckIn(s, employeeId, at, method), {
        action: `Check-in (${method === "face" ? "face match" : "QR badge"}) for ${employeeId}`,
        after: { employeeId, branchId, inAt: at, method },
      });
    },
    [mutate, state.offline, state.queue.length],
  );

  const checkOut = useCallback(
    (employeeId: string) => {
      const now = new Date();
      const at = toHHMM(now.getHours() * 60 + now.getMinutes());
      const date = todayISO();
      const shift = shiftOf(state, employeeId);
      const rec = state.records.find(
        (r) => r.employeeId === employeeId && r.date === date,
      );
      // Nothing open to close — skip instead of logging a phantom check-out entry.
      if (!rec) return;
      mutate(
        (s) => {
          const idx = s.records.findIndex(
            (r) => r.employeeId === employeeId && r.date === date,
          );
          if (idx < 0) return s;
          const target = s.records[idx];
          const computed = computeDay({ ...target, outAt: at }, shift);
          const status: AttendanceStatus =
            computed.earlyMin > 0
              ? "early-out"
              : target.status === "late"
                ? "late"
                : "present";
          return {
            ...s,
            records: s.records.map((r, i) =>
              i === idx ? { ...r, outAt: at, status } : r,
            ),
          };
        },
        {
          action: `Check-out for ${employeeId}`,
          before: { outAt: rec?.outAt ?? null },
          after: { outAt: at },
        },
      );
    },
    [mutate, state],
  );

  const requestLeave = useCallback(
    (input: {
      employeeId: string;
      type: LeaveType;
      from: string;
      to: string;
      reason: string;
    }) => {
      const leave: LeaveRequest = {
        id: `LV-${Math.floor(1000 + Math.random() * 9000)}`,
        employeeId: input.employeeId,
        type: input.type,
        from: input.from,
        to: input.to,
        reason: input.reason,
        status: "pending",
        submittedAt: new Date().toISOString(),
      };
      mutate((s) => ({ ...s, leaves: [leave, ...s.leaves] }), {
        action: `Submit ${input.type} leave for ${input.employeeId}`,
        after: leave,
      });
    },
    [mutate],
  );

  const decideLeave = useCallback(
    (id: string, decision: LeaveStatus) => {
      const before = state.leaves.find((l) => l.id === id);
      mutate(
        (s) => {
          const target = s.leaves.find((l) => l.id === id);
          if (!target) return s;
          const leaves = s.leaves.map((l) =>
            l.id === id ? { ...l, status: decision } : l,
          );
          let records = s.records;
          if (decision === "approved") {
            for (const day of datesBetween(target.from, target.to)) {
              const idx = records.findIndex(
                (r) => r.employeeId === target.employeeId && r.date === day,
              );
              if (idx >= 0) {
                records = records.map((r, i) =>
                  i === idx
                    ? { ...r, inAt: null, outAt: null, status: "leave" }
                    : r,
                );
              } else {
                records = [
                  ...records,
                  {
                    id: `R-${target.employeeId}-${day}`,
                    employeeId: target.employeeId,
                    date: day,
                    inAt: null,
                    outAt: null,
                    status: "leave",
                  },
                ];
              }
            }
          }
          return { ...s, leaves, records };
        },
        {
          action: `${decision === "approved" ? "Approved" : "Rejected"} leave ${id}`,
          before: before ? { status: before.status } : null,
          after: { status: decision },
        },
      );
    },
    [mutate, state.leaves],
  );

  const flushQueue = useCallback(() => {
    if (state.queue.length === 0) return;
    const items = [...state.queue];
    mutate(
      (s) => {
        let next = s;
        for (const item of items) {
          if (item.kind === "shift") {
            next = {
              ...next,
              employees: next.employees.map((e) =>
                e.id === item.employeeId ? { ...e, shiftId: item.shiftId } : e,
              ),
            };
          } else {
            next = applyCheckIn(
              next,
              item.employeeId,
              item.inAt,
              item.method,
              item.date,
            );
          }
        }
        return { ...next, queue: [] };
      },
      {
        action: `SYNC_RECONCILIATION: Flushed ${items.length} queued record(s)`,
        before: { queued: items.length },
        after: { queued: 0, synced: items.map((i) => i.employeeId) },
      },
    );
  }, [mutate, state.queue]);

  const exportData = useCallback(
    (format: "json" | "csv", branchFilter?: string) => {
      const rows = state.records
        .map((r) => {
          const emp = state.employees.find((e) => e.id === r.employeeId);
          return {
            ...r,
            employeeName: emp?.name ?? "",
            employeeNameAm: emp?.nameAm ?? "",
            branch: emp?.branchId ?? "",
            shift: shiftOf(state, r.employeeId).id,
          };
        })
        .filter((r) => !branchFilter || r.branch === branchFilter);
      const stamp = todayISO();
      const meta = {
        exportTimestamp: new Date().toISOString(),
        activeRole: state.role,
        branchFilter: branchFilter ?? "all",
        systemVersion: "GAMS v1.0 Enterprise Pilot",
      };
      if (format === "json") {
        download(
          `gams-attendance-${stamp}.json`,
          JSON.stringify(
            {
              meta,
              generatedAt: new Date().toISOString(),
              system: "GAMS — Ethiopian Customs Commission",
              exportedBy: state.currentEmployeeId,
              records: rows,
              leaves: state.leaves,
            },
            null,
            2,
          ),
          "application/json",
        );
      } else {
        const header =
          '"id","employeeId","employeeName","employeeNameAm","branch","date","inAt","outAt","status","shift"';
        const body = rows
          .map((r) =>
            [
              r.id,
              r.employeeId,
              r.employeeName,
              r.employeeNameAm,
              r.branch,
              r.date,
              r.inAt ?? "",
              r.outAt ?? "",
              r.status,
              r.shift,
            ]
              .map(csvCell)
              .join(","),
          )
          .join("\n");
        download(`gams-attendance-${stamp}.csv`, `${header}\n${body}`, "text/csv");
      }
      mutate((s) => s, {
        action: `Export ${format.toUpperCase()} of attendance ledger`,
        after: {
          format,
          records: rows.length,
          branchFilter: branchFilter ?? "all",
        },
      });
    },
    [mutate, state],
  );

  const exportAudit = useCallback(
    (format: "json" | "csv") => {
      const rows = state.audit.map((e) => ({
        id: e.id,
        at: e.at,
        actorId: e.actorId,
        actorRole: e.actorRole,
        action: e.action,
        ip: e.ip,
        device: e.device,
      }));
      const stamp = todayISO();
      const meta = {
        exportTimestamp: new Date().toISOString(),
        activeRole: state.role,
        branchFilter: "all",
        systemVersion: "GAMS v1.0 Enterprise Pilot",
      };
      if (format === "json") {
        download(
          `gams-audit-${stamp}.json`,
          JSON.stringify(
            {
              meta,
              generatedAt: new Date().toISOString(),
              system: "GAMS — Ethiopian Customs Commission",
              exportedBy: state.currentEmployeeId,
              entries: state.audit,
            },
            null,
            2,
          ),
          "application/json",
        );
      } else {
        const header = "id,at,actorId,actorRole,action,ip,device";
        const body = rows
          .map((r) =>
            [r.id, r.at, r.actorId, r.actorRole, r.action, r.ip, r.device]
              .map(csvCell)
              .join(","),
          )
          .join("\n");
        download(`gams-audit-${stamp}.csv`, `${header}\n${body}`, "text/csv");
      }
      mutate((s) => s, {
        action: `Export ${format.toUpperCase()} of audit ledger`,
        after: { format, entries: rows.length },
      });
    },
    [mutate, state],
  );

  const reportSecurityViolation = useCallback(
    (detail: string) => {
      mutate((s) => s, {
        action: "SECURITY_VIOLATION: Mock Location Blocked",
        after: {
          detail,
          branchId:
            state.employees.find((e) => e.id === state.currentEmployeeId)?.branchId ??
            null,
          device: deviceFingerprint(),
        },
      });
    },
    [mutate, state.currentEmployeeId, state.employees],
  );

  const shiftFor = useCallback(
    (employeeId: string) => shiftOf(state, employeeId),
    [state],
  );

  const branchName = useCallback((branchId: string) => {
    return branches.find((b) => b.id === branchId)?.name ?? branchId;
  }, []);

  const value = useMemo<GamsApi>(
    () => ({
      ...state,
      t,
      setLang,
      setCalendar,
      setRole,
      setOffline,
      assignShift,
      checkIn,
      checkOut,
      requestLeave,
      decideLeave,
      flushQueue,
      exportData,
      exportAudit,
      reportSecurityViolation,
      shiftFor,
      branchName,
    }),
    [
      state,
      t,
      setLang,
      setCalendar,
      setRole,
      setOffline,
      assignShift,
      checkIn,
      checkOut,
      requestLeave,
      decideLeave,
      flushQueue,
      exportData,
      exportAudit,
      reportSecurityViolation,
      shiftFor,
      branchName,
    ],
  );

  return <GamsContext.Provider value={value}>{children}</GamsContext.Provider>;
}

export function useGams(): GamsApi {
  const ctx = useContext(GamsContext);
  if (!ctx) throw new Error("useGams must be used inside GamsProvider");
  return ctx;
}

export function employeesOfBranch(
  employees: Employee[],
  branchId?: string,
): Employee[] {
  return branchId ? employees.filter((e) => e.branchId === branchId) : employees;
}