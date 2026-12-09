// AUTO-GENERATED from FastAPI OpenAPI schema via scripts/gen_openapi_types.py
// Property names are camelCase to match src/api/client.js snakeToCamel() output.

export interface AnalyticsOut {
  partiesTotal: number;
  waitingCount: number;
  assignedCount: number;
  seatedCount: number;
  partiesServed: number;
  clearedCount: number;
  noShowCount: number;
  cancelledCount: number;
  noShowRatePct: number;
  avgWaitMinutes?: number | null;
  avgQuoteDeltaMinutes?: number | null;
  longestCurrentWaitMinutes?: number | null;
  avgTurnMinutes?: number | null;
  occupiedTables: number;
  totalTables: number;
  occupancyPct: number;
  seatedCovers: number;
  totalSeats: number;
  busiestHours: Array<HourBucketOut>;
}

export interface AssignOut {
  seatingId: string;
  partyId: string;
  table: string;
  assignedAt: string;
}

export interface AuditEventOut {
  id: number;
  at: string;
  kind: "joined" | "quoted" | "assigned" | "seated" | "left" | "cleared" | "cancelled" | "no_show" | "edited";
  actor: string;
  partyId: string;
  partyName: string;
  seatingId?: string | null;
  table?: string | null;
  details?: Record<string, unknown>;
}

export interface AuditLogOut {
  events: Array<AuditEventOut>;
  total: number;
  limit: number;
  offset: number;
}

export interface ClearOut {
  seatingId: string;
  table: string;
  turnMinutes: number;
  clearedAt: string;
}

export interface EventOut {
  at: string;
  kind: "joined" | "quoted" | "assigned" | "seated" | "left" | "cleared" | "cancelled" | "no_show" | "edited";
  actor?: string | null;
  covers?: number | null;
  quotedMinutes?: number | null;
  table?: string | null;
  waitedMinutes?: number | null;
  turnMinutes?: number | null;
  reason?: string | null;
  fields?: Array<string> | null;
}

export interface FloorOut {
  branch: string;
  free: number;
  tables: Array<TableOut>;
}

export interface HealthOut {
  status: "ok";
}

export interface HourBucketOut {
  hour: number;
  label: string;
  parties: number;
  covers: number;
}

export interface JoinIn {
  name: string;
  covers: number;
  phone?: string | null;
  notes?: string | null;
}

export interface JoinOut {
  partyId: string;
  guestCode: string;
  name: string;
  covers: number;
  notes?: string | null;
  position: number;
  joinedAt: string;
  quotedMinutes: number;
  quotedAt: string;
}

export interface LeaveOut {
  seatingId: string;
  leftAt: string;
}

export interface PartyListOut {
  parties: Array<PartyOut>;
  total: number;
}

export interface PartyOut {
  partyId: string;
  guestCode?: string | null;
  name: string;
  covers: number;
  notes?: string | null;
  state: "waiting" | "assigned" | "seated" | "left" | "cleared" | "cancelled" | "no_show";
  position: number;
  queuePosition?: number | null;
  estimatedWaitMinutes?: number | null;
  joinedAt: string;
  quotedMinutes: number;
  quotedAt: string;
  waitedMinutes?: number | null;
  table?: string | null;
  seatingId?: string | null;
  events: Array<EventOut>;
}

export interface PartyPatchIn {
  name?: string | null;
  covers?: number | null;
  phone?: string | null;
  notes?: string | null;
}

export interface SeatIn {
  partyId: string;
  table: string;
}

export interface SeatOut {
  seatingId: string;
  partyId: string;
  table: string;
  seatedAt: string;
  waitedMinutes: number;
}

export interface SettingsOut {
  defaultQuoteMinutes: number;
  smallPartyUpgrade: "never" | "when_nobody_larger_waits" | "always";
  maxCovers: number;
}

export interface SettingsPatchIn {
  defaultQuoteMinutes?: number | null;
  smallPartyUpgrade?: "never" | "when_nobody_larger_waits" | "always" | null;
}

export interface TableOut {
  no: string;
  seats: number;
  section: "Window" | "Garden" | "Indoor";
  state: "free" | "assigned" | "seated" | "uncleared";
  partyId?: string | null;
  seatingId?: string | null;
  seatedMinutes?: number | null;
}
