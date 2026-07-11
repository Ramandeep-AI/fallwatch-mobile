import type {
  Alert,
  Device,
  DailyStat,
  EventList,
  FallEvent,
  HealthResponse,
  HourlyStat,
  PushTokenRecord,
  ServerConfig,
  StatsSummary,
} from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// The demo server speaks plain HTTP, so a bare host defaults to http://.
export function normalizeServerUrl(input: string): string {
  let url = input.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  return url;
}

export interface EventsQuery {
  limit?: number;
  offset?: number;
  device_id?: number;
  event_type?: string;
}

export interface AlertsQuery {
  acknowledged?: boolean;
  limit?: number;
}

function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const pairs = Object.entries(params).filter(([, v]) => v !== undefined);
  if (pairs.length === 0) return '';
  const search = new URLSearchParams();
  for (const [key, value] of pairs) {
    search.append(key, String(value));
  }
  return `?${search.toString()}`;
}

export class FallWatchClient {
  constructor(private readonly config: ServerConfig) {}

  private async request<T>(
    path: string,
    init: { method?: string; body?: unknown; timeoutMs?: number } = {},
  ): Promise<T> {
    const { method = 'GET', body, timeoutMs = 10_000 } = init;
    const headers: Record<string, string> = {};
    if (this.config.apiKey) {
      headers['X-API-Key'] = this.config.apiKey;
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch(`${this.config.url}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ApiError('Request timed out — check the server address and your connection.');
      }
      throw new ApiError('Could not reach the server — check the address and your connection.');
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      let detail: string | undefined;
      try {
        detail = ((await response.json()) as { detail?: string }).detail;
      } catch {
        // non-JSON error body; fall through to the generic message
      }
      throw new ApiError(detail ?? `Request failed (HTTP ${response.status})`, response.status);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  health() {
    return this.request<HealthResponse>('/api/v1/health', { timeoutMs: 6_000 });
  }

  statsSummary() {
    return this.request<StatsSummary>('/api/v1/stats/summary');
  }

  statsDaily(days = 14) {
    return this.request<DailyStat[]>(`/api/v1/stats/daily${toQueryString({ days })}`);
  }

  statsHourly(days = 30) {
    return this.request<HourlyStat[]>(`/api/v1/stats/hourly${toQueryString({ days })}`);
  }

  devices() {
    return this.request<Device[]>('/api/v1/devices');
  }

  events(query: EventsQuery = {}) {
    return this.request<EventList>(`/api/v1/events${toQueryString({ ...query })}`);
  }

  event(id: number) {
    return this.request<FallEvent>(`/api/v1/events/${id}`);
  }

  alerts(query: AlertsQuery = {}) {
    return this.request<Alert[]>(`/api/v1/alerts${toQueryString({ ...query })}`);
  }

  acknowledgeAlert(id: number) {
    return this.request<Alert>(`/api/v1/alerts/${id}/acknowledge`, { method: 'POST' });
  }

  registerPushToken(token: string, deviceName?: string) {
    return this.request<PushTokenRecord>('/api/v1/push-tokens', {
      method: 'POST',
      body: { token, device_name: deviceName ?? null },
    });
  }
}
