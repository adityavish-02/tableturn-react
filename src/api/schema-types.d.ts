// AUTO-GENERATED from FastAPI OpenAPI schema via scripts/gen_openapi_types.py
// Property names are camelCase to match src/api/client.js snakeToCamel() output.

export interface ClearOut {
  seatingId: string;
  table: string;
  turnMinutes: number;
  clearedAt: string;
}

export interface EventOut {
  at: string;
  kind: "joined" | "quoted" | "seated" | "left" | "cleared";
  covers?: number | null;
  quotedMinutes?: number | null;
  table?: string | null;
  waitedMinutes?: number | null;
  turnMinutes?: number | null;
}

export interface FloorOut {
  branch: string;
  free: number;
  tables: Array<TableOut>;
}

export interface HealthOut {
  status: "ok";
}

export interface JoinIn {
  name: string;
  covers: number;
  phone?: string | null;
}

export interface JoinOut {
  partyId: string;
  name: string;
  covers: number;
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
  name: string;
  covers: number;
  state: "waiting" | "seated" | "left" | "cleared";
  position: number;
  queuePosition?: number | null;
  joinedAt: string;
  quotedMinutes: number;
  quotedAt: string;
  waitedMinutes?: number | null;
  table?: string | null;
  events: Array<EventOut>;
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

export interface TableOut {
  no: string;
  seats: number;
  section: "Window" | "Garden" | "Indoor";
  state: "free" | "seated" | "uncleared";
  partyId?: string | null;
  seatingId?: string | null;
  seatedMinutes?: number | null;
}
