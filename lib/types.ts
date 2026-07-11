// Mirrors backend/schemas.py in fallwatch-platform.

export interface HealthResponse {
  status: string;
}

export interface StatsSummary {
  total_events: number;
  events_today: number;
  falls_today: number;
  avg_confidence: number | null;
  active_devices_24h: number;
}

export interface DailyStat {
  date: string;
  count: number;
  falls: number;
}

export interface HourlyStat {
  hour: number;
  count: number;
}

export interface Device {
  id: number;
  name: string;
  location: string;
  status: string;
  created_at: string;
}

export interface Person {
  id: number;
  name: string;
  risk_level: string;
  created_at: string;
}

export interface FallEvent {
  id: number;
  device_id: number;
  person_id: number | null;
  event_type: string;
  confidence: number;
  timestamp: string;
  video_frame_path: string | null;
  notes: string | null;
  device: Device;
  person: Person | null;
}

export interface EventList {
  total: number;
  limit: number;
  offset: number;
  items: FallEvent[];
}

export interface Alert {
  id: number;
  event_id: number;
  alert_type: string;
  sent_at: string;
  acknowledged_at: string | null;
  event: FallEvent;
}

export interface PushTokenRecord {
  id: number;
  token: string;
  device_name: string | null;
  created_at: string;
}

export interface ServerConfig {
  url: string;
  apiKey?: string;
}
