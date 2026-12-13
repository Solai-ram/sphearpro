# OpenWA VPS Deployment & Application Integration Guide

OpenWA (`v0.30.3`) is deployed on the Hostinger VPS (`200.234.45.171`) at `/opt/openwa` and connected directly to the existing `hislite-network` Docker network.

---

## 1. Deployment Architecture & Access

```mermaid
flowchart LR
  subgraph Hostinger VPS
    HIS["HIS-Lite API<br/>(hislite-prod-api-1)"] -->|"http://openwa-api:2785<br/>(hislite-network)"| OWA["OpenWA API & Dashboard<br/>(openwa-api:2785)"]
    OWA -->|"Webhooks (HTTP POST)"| HIS
    OWA --> SQLite[("SQLite + Media<br/>openwa_openwa-data")]
  end
  Admin["Admin Browser"] -->|"SSH Tunnel<br/>localhost:2785"| OWA
```

| Surface | URL | Notes |
| :--- | :--- | :--- |
| **Internal API (from HIS-Lite containers)** | `http://openwa-api:2785` | Private Docker DNS on `hislite-network`; not exposed to the public internet |
| **Host Localhost** | `http://127.0.0.1:2785` | Bound to loopback only (`ufw` blocks external port `2785`) |
| **Dashboard UI** | `http://localhost:2785` | Access via SSH tunnel (see below) |
| **Swagger / OpenAPI Docs** | `http://localhost:2785/api/docs` | Interactive API explorer via SSH tunnel |
| **Health Check** | `GET /api/health/ready` | Returns `200` when main & data DBs are up |

### Opening the Dashboard & Swagger UI from Your Machine

Run an SSH port-forward from your local computer:

```bash
ssh -L 2785:127.0.0.1:2785 root@200.234.45.171
```

Then open **http://localhost:2785** in your browser and sign in with the Master API Key from `/opt/openwa/.env`.

---

## 2. Authentication & API Keys

Every API request (except `/api/health/*`) requires authentication via either header:

- `X-API-Key: <your-api-key>`
- `Authorization: Bearer <your-api-key>`

### Configured Master Key
Your initial admin key is stored in `/opt/openwa/.env` (`API_MASTER_KEY`):
```text
e1808ab44d820d984650784695ed7860032fdf610f8a1a719be13a8796677458
```

### Best Practice: Unscoped Operator Key for HIS-Lite
Since HIS-Lite itself will create and manage WhatsApp sessions per clinic/user (via `POST /api/sessions`), HIS-Lite needs an **unscoped Operator** key (session-scoped keys are rejected with `403` on `POST /api/sessions`):

1. Create an `operator` key with **no sessions selected** (`allowedSessions` omitted/empty) via `POST /api/auth/api-keys` using the Master Key (or in the Dashboard under **API Keys**).
2. Store that key in `/opt/his-lite/.env.production` (never expose it to the frontend browser):
   ```env
   OPENWA_BASE_URL=http://openwa-api:2785
   OPENWA_API_KEY=owa_k1_...
   OPENWA_WEBHOOK_SECRET=your-strong-webhook-secret-min-16-chars
   ```

---

## 3. Embedding "Link WhatsApp" Inside HIS-Lite (In-App Flow)

To let clinics/users link their WhatsApp directly inside the HIS-Lite UI (without ever opening OpenWA's dashboard), **HIS-Lite's backend acts as a secure proxy** between the HIS-Lite React frontend and `http://openwa-api:2785`.

```mermaid
sequenceDiagram
  actor User as Clinic Admin (HIS-Lite UI)
  participant Web as HIS-Lite Frontend
  participant API as HIS-Lite Backend (api:4000)
  participant OWA as OpenWA (openwa-api:2785)

  User->>Web: Click "Link WhatsApp"
  Web->>API: POST /api/whatsapp/connect
  API->>OWA: GET /api/sessions?name=clinic-{id} (or POST /api/sessions)
  API->>OWA: POST /api/sessions/{sessionId}/start
  API-->>Web: { sessionId, status: "starting" }
  loop Poll every 2-3s until status == "ready"
    Web->>API: GET /api/whatsapp/qr
    API->>OWA: GET /api/sessions/{sessionId}/qr
    OWA-->>API: { qrCode: "data:image/png;base64,...", status: "qr_ready" }
    API-->>Web: { qrCode, status }
    Web-->>User: Render <img src={qrCode} />
  end
  User->>OWA: Scans QR on WhatsApp mobile app
  OWA->>API: Webhook: session.authenticated / session.status ("ready")
  Web->>API: GET /api/whatsapp/status
  API-->>Web: { status: "ready", phoneNumber: "..." }
```

### A. HIS-Lite Backend Service (NestJS / TypeScript)

Store `openwaSessionId` (UUID) on your Clinic/Tenant table in Postgres, then implement these methods in your HIS-Lite NestJS `WhatsAppService`:

```typescript
import { Injectable } from '@nestjs/common';

@Injectable()
export class WhatsAppService {
  private readonly baseUrl = process.env.OPENWA_BASE_URL || 'http://openwa-api:2785';
  private readonly apiKey = process.env.OPENWA_API_KEY!;

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'X-API-Key': this.apiKey,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenWA ${res.status}: ${text}`);
    }
    return res.json() as Promise<T>;
  }

  /** 1. Ensure a session exists for this clinic, start it, and ensure webhook is registered */
  async connectClinic(clinicId: string) {
    const sessionName = `clinic-${clinicId}`;
    const existing = await this.request<Array<{ id: string; status: string }>>(
      `/api/sessions?name=${encodeURIComponent(sessionName)}`,
    );

    const session =
      existing[0] ??
      (await this.request<{ id: string; status: string }>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ name: sessionName }),
      }));

    // Save session.id to your Clinic record in Postgres here

    if (session.status !== 'ready' && session.status !== 'qr_ready') {
      await this.request(`/api/sessions/${session.id}/start`, { method: 'POST' });
    }

    // Register webhook once if not already registered
    const webhooks = await this.request<Array<{ url: string }>>(
      `/api/sessions/${session.id}/webhooks`,
    );
    const webhookUrl = 'http://api:4000/api/v1/whatsapp/webhook';
    if (!webhooks.some((w) => w.url === webhookUrl)) {
      await this.request(`/api/sessions/${session.id}/webhooks`, {
        method: 'POST',
        body: JSON.stringify({
          url: webhookUrl,
          events: ['message.received', 'message.ack', 'session.status', 'session.disconnected'],
          secret: process.env.OPENWA_WEBHOOK_SECRET,
          active: true,
        }),
      });
    }

    return session;
  }

  /** 2. Fetch QR code (data:image/png;base64,...) for HIS-Lite UI */
  async getQr(sessionId: string) {
    return this.request<{ qrCode: string; status: string }>(`/api/sessions/${sessionId}/qr`);
  }

  /** 3. Alternative: Request 8-char phone pairing code */
  async requestPairingCode(sessionId: string, phoneNumber: string) {
    const digits = phoneNumber.replace(/\D/g, '');
    return this.request<{ pairingCode: string; status: string }>(
      `/api/sessions/${sessionId}/pairing-code`,
      {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: digits }),
      },
    );
  }

  /** 4. Poll current session status */
  async getStatus(sessionId: string) {
    return this.request<{ id: string; status: string; phoneNumber?: string | null }>(
      `/api/sessions/${sessionId}`,
    );
  }

  /** 5. Disconnect / unlink WhatsApp from HIS-Lite UI */
  async disconnect(sessionId: string) {
    return this.request(`/api/sessions/${sessionId}/logout`, { method: 'POST' });
  }
}
```

### B. HIS-Lite Frontend (React) "Link WhatsApp" Component

`GET /api/sessions/:sessionId/qr` returns `qrCode` already formatted as `data:image/png;base64,...`, so your React UI can render it directly in an `<img>` tag:

```tsx
// Example polling flow inside HIS-Lite Settings -> WhatsApp Integration
useEffect(() => {
  if (!linking) return;
  const timer = setInterval(async () => {
    const statusRes = await api.get('/whatsapp/status');
    if (statusRes.data.status === 'ready') {
      setConnected(true);
      setQrCode(null);
      setLinking(false);
      return;
    }
    if (statusRes.data.status === 'qr_ready') {
      const qrRes = await api.get('/whatsapp/qr');
      setQrCode(qrRes.data.qrCode); // "data:image/png;base64,..."
    }
  }, 3000);
  return () => clearInterval(timer);
}, [linking]);

// Render:
// {qrCode && <img src={qrCode} alt="Scan with WhatsApp" className="w-64 h-64" />}
```

> [!NOTE]
> - **QR vs. Pairing Code**: QR code (`GET /api/sessions/:sessionId/qr`) is the safest default. Note that on `whatsapp-web.js`, requesting a pairing code for a number that already has another active linked session can log out that existing session; prefer QR when possible.
> - **Auto-reconnect**: `AUTO_START_SESSIONS=true` is enabled in `/opt/openwa/.env`, so linked clinics stay connected across container/VPS restarts.
> - **Memory awareness**: On this 3.8 GiB VPS (~2.4 GiB free), each `whatsapp-web.js` session uses ~300–500 MB RAM (Chromium). If you plan to link **more than 3–4 concurrent clinic sessions** on this VPS, switch OpenWA's engine to `baileys` (~30–80 MB RAM per session) or upgrade VPS RAM.

---

## 4. Phone Number & `chatId` Format

- **Individual chats**: `<country_code><number>@c.us` — digits only, no `+`, no spaces, no leading `0` (e.g., `919876543210@c.us`).
- **Group chats**: `<group_id>@g.us`

### Helper: Normalize Phone & Check WhatsApp Registration
Before sending critical notifications, you can verify whether a number is registered on WhatsApp:
```http
GET /api/sessions/{sessionId}/contacts/check/{number}
```
Example: `GET /api/sessions/<sessionId>/contacts/check/919876543210`

---

## 5. Sending Messages from HIS-Lite (NestJS / TypeScript)

You can use either the official `@rmyndharis/openwa` TypeScript SDK or standard `fetch` / `axios`.

### A. Using the Official TypeScript SDK

```bash
npm install @rmyndharis/openwa
```

```typescript
import { OpenWAClient, OpenWAConflictError } from '@rmyndharis/openwa';

const openwa = new OpenWAClient({
  baseUrl: process.env.OPENWA_BASE_URL || 'http://openwa-api:2785',
  apiKey: process.env.OPENWA_API_KEY!,
});

export function toWhatsAppChatId(phone: string, defaultCountryCode = '91'): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  const full = digits.length === 10 ? `${defaultCountryCode}${digits}` : digits;
  return `${full}@c.us`;
}

// Send Appointment Reminder (Text)
export async function sendAppointmentReminder(phone: string, patientName: string, slot: string) {
  const sessionId = process.env.OPENWA_SESSION_ID!;
  try {
    return await openwa.messages.sendText(sessionId, {
      chatId: toWhatsAppChatId(phone),
      text: `Hello ${patientName}, reminder for your appointment on ${slot}.`,
    });
  } catch (err) {
    if (err instanceof OpenWAConflictError) {
      // Session not ready (409) or duplicate idempotency key
      throw new Error('WhatsApp session is not connected');
    }
    throw err;
  }
}

// Send Lab Report / Invoice PDF
export async function sendPdfDocument(phone: string, pdfUrl: string, filename: string, caption?: string) {
  const sessionId = process.env.OPENWA_SESSION_ID!;
  return openwa.messages.sendDocument(sessionId, {
    chatId: toWhatsAppChatId(phone),
    mediaUrl: pdfUrl,
    filename,
    caption,
  });
}
```

### B. Direct REST API Reference (for `fetch` / any language)

All endpoints are prefixed with `/api/sessions/{sessionId}/messages`:

| Action | Method & Path | Key Body Fields |
| :--- | :--- | :--- |
| **Send Text** | `POST /send-text` | `{ "chatId": "919876543210@c.us", "text": "Hello" }` |
| **Send Document (PDF)** | `POST /send-document` | `{ "chatId": "...", "mediaUrl": "https://...", "filename": "report.pdf", "caption": "..." }` *(or `mediaBase64` + `mimetype`)* |
| **Send Image** | `POST /send-image` | `{ "chatId": "...", "mediaUrl": "https://...", "caption": "..." }` |
| **Send Template** | `POST /send-template` | `{ "chatId": "...", "templateId": "...", "variables": { ... } }` |
| **Send Bulk** | `POST /send-bulk` | `{ "messages": [...], "delayBetweenMessages": 3000 }` |
| **Reply to Message** | `POST /reply` | `{ "chatId": "...", "quotedMessageId": "...", "text": "..." }` |
| **List Stored Messages** | `GET /?chatId=...&limit=50` | Query params: `chatId`, `limit`, `offset`, `messageId` |

> [!TIP]
> **Idempotent Retries**: Pass an `Idempotency-Key: <unique-uuid>` header on `POST /send-*` requests so network retries from HIS-Lite never send duplicate WhatsApp messages to patients.

---

## 6. Receiving Inbound Messages & Status Updates (Webhooks)

OpenWA pushes real-time events to your application over HTTP `POST`. Since HIS-Lite runs on `hislite-network`, OpenWA can deliver webhooks directly to `http://api:4000/api/v1/whatsapp/webhook` without leaving the VPS.

### Register a Webhook

```bash
curl -s -X POST "http://127.0.0.1:2785/api/sessions/<sessionId>/webhooks" \
  -H "X-API-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "http://api:4000/api/v1/whatsapp/webhook",
    "events": ["message.received", "message.ack", "session.status", "session.disconnected"],
    "secret": "your-strong-webhook-secret-min-16-chars",
    "active": true
  }'
```

### Supported Webhook Events
- **Messages**: `message.received`, `message.sent`, `message.ack`, `message.receipt`, `message.failed`, `message.revoked`, `message.reaction`, `message.edited`
- **Sessions**: `session.status`, `session.qr`, `session.authenticated`, `session.disconnected`, `session.reconnect_loop`, `session.restriction`
- **Other**: `presence.update`, `poll.vote`, `event.response`, `group.join`, `group.leave`, `group.update`, `group.join_request`, `call.received`, `call.accepted`, `call.rejected`, `call.missed`, or `"*"` for all events.

### Delivery Headers & HMAC-SHA256 Verification

Every webhook request includes:
- `X-OpenWA-Event`: Event name (e.g. `message.received`)
- `X-OpenWA-Delivery-Id`: Unique ID for this delivery attempt
- `X-OpenWA-Idempotency-Key`: Stable key across retries (use for deduplication)
- `X-OpenWA-Retry-Count`: `0` on first attempt
- `X-OpenWA-Signature`: `sha256=<hex>` HMAC-SHA256 over the **raw JSON request body**

Example NestJS / Express signature verification:

```typescript
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyOpenWASignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader?.startsWith('sha256=')) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
```

---

## 7. VPS Operations & Anti-Ban Guardrails

### Production Configuration (`/opt/openwa`)
- **Database**: SQLite (`./data/openwa.sqlite`, persisted in Docker volume `openwa_openwa-data`)
- **Media Storage**: Local (`./data/media` inside `openwa_openwa-data`)
- **Send Pacing**: `SEND_PACING_ENABLED=true` (enforces per-session warmup daily caps and consecutive-failure circuit breaker)
- **Memory Limit**: `OPENWA_MEM_LIMIT=1536m` (safe alongside `hislite-prod` on the 3.8 GiB VPS)
- **Docker Override**: `/opt/openwa/docker-compose.override.yml` attaches `openwa-api` to `hislite-network` and disables `docker-proxy`.

### Common Maintenance Commands (on VPS)

```bash
cd /opt/openwa

# Check status & logs
docker compose ps
docker compose logs -f openwa-api

# Restart OpenWA
docker compose restart openwa-api

# Backup SQLite DB, sessions, and media
./scripts/backup.sh
```

### Safe-Sending Checklist
1. **Warm up new numbers** for several days with normal two-way chats before automating high volumes.
2. **Only message opted-in users** (appointment confirmations, OTPs, lab reports, billing updates).
3. **Avoid cold-blasting** uncontacted numbers.
4. **Keep an SMS/email fallback** for critical alerts (e.g., login OTPs) in case WhatsApp temporarily disconnects or restricts the number.
