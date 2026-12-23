# VoxGuard 🛡️

**AI Voice Agent Safety & Invariant Verification**

VoxGuard is a multi-tenant platform for auditing AI voice-agent conversations. Organizations submit call transcripts, which are analyzed using a deterministic rule engine and Google Gemini. The platform stores every violation with its transcript evidence, and lets administrators review the results.

The platform includes authentication, role-based access control, and organization-level data isolation, allowing multiple organizations to securely manage and monitor their own call data within a single platform.

## 🚀 Key Features

- 🤖 **Hybrid Evaluation:** A deterministic rule engine plus Gemini-based AI evaluation.
- 🛡️ **Five Policies:** False guarantees, financial misinformation, privacy, transaction accuracy, unauthorized actions.
- 📋 **Evidence-Backed Findings:** Category, severity, confidence score, explanation and quoted transcript evidence.
- 🏢 **Multi-Tenant SaaS:** Each client organization sees only its own calls, violations, analytics and users.
- 🔐 **Secure Authentication:** Invitation-only accounts, role-based access, audit log.

## 👥 User Roles

| Role | Permissions |
|---|---|
| `super_admin` (platform owner) | See every organization and all calls/violations; create and deactivate organizations; invite and deactivate users; change the global policies; submit calls on behalf of an organization. |
| `client_admin` | Everything inside their own organization: submit calls, review/dismiss violations, manage the team and organization profile. |
| `client_member` | View their organization's calls, violations and analytics; submit calls. Cannot review violations or manage the team. |

Permissions are enforced on the server for every request. The frontend only hides links.

## 🛠️ Technology Stack

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS

### Backend
- Node.js
- Express
- TypeScript

### Database
- MongoDB
- Mongoose

### Authentication & Security
- bcrypt (bcryptjs)
- JWT in an httpOnly cookie

### AI Evaluation
- Google Gemini API

### Validation & Testing
- Zod
- Node.js test runner
- tsx

### Hosting
- Vercel (frontend)
- Render (backend)
- MongoDB Atlas (database)

## 🏗️ Project Architecture

1. **Super Admin Setup:** The first Super Admin account is created using environment variables through the bootstrap script. The Super Admin then logs in to the platform.
2. **Organization Management:** The Super Admin creates organizations and sends invitations to their users. Organization Admins can also invite users to join their own organization.
3. **Invitation and Registration:** Invited users accept their invitations and complete registration. Their organization and role are assigned based on the invitation, not user-provided signup data.
4. **Authentication and Access:** Users sign in, and the server sets an `httpOnly` JWT cookie. Access to platform features is controlled by role-based permissions.
5. **Call Submission:** Authorized users submit call transcripts. The server associates each call with the correct `organizationId`. Super Admin can select an organization when submitting a call.
6. **AI-Powered Evaluation:** The deterministic rule engine and Google Gemini analyze the submitted transcript. Gemini's JSON response is validated, and its evidence quotes are checked against the original transcript.
7. **Storage and Review:** Call status, violations, transcript evidence and audit logs are stored in MongoDB with organization-level association.
8. **Tenant Isolation:** Client users can access only their organization's data. Super Admin has platform-wide access, while organization-level queries are scoped using `tenantScope` in `src/server/src/middleware/tenant.ts`.

## 🔒 Security Design

- Passwords hashed with bcrypt (cost 12); 10+ character policy; account lockout after 5 failed logins (15 min).
- Login errors are generic and take similar time whether or not the email exists.
- JWT in an `httpOnly`, `SameSite=Lax`, `Secure` (production) cookie, never in `localStorage`. The user and organization are re-checked in the database on every request, so deactivation and password changes take effect immediately.
- Invitation tokens: 256-bit random, only the SHA-256 hash is stored, 72-hour expiry, single use. The role comes from the invitation, never from the signup form. `super_admin` cannot be invited or registered through the API.
- Write requests from an unknown browser `Origin` are rejected (CSRF defence in depth).
- Request bodies are validated with strict Zod schemas: unknown fields such as `role` or `organizationId` are rejected.
- Call IDs are unique per organization, so one tenant can never learn whether another tenant used an ID.
- There is no hardcoded admin: the first Super Admin is created from environment variables.

## 📂 Repository Structure

```text
voxguard/
├── README.md
├── render.yaml
├── .gitignore
├── src/
│   ├── client/            # React frontend
│   └── server/            # Express backend
└── tests/                 # Automated tests
```

## ⚙️ Local Development

**Prerequisites:** Node.js 22, npm, MongoDB running locally (or an Atlas URI), optional Gemini API key.

### 1. Backend Setup

```bash
cd src/server
npm ci
cp .env.example .env
```

Edit `.env` (see [Environment Variables](#-environment-variables-srcserverenv)).

Create the first Super Admin:

```bash
npm run bootstrap:admin
```

Start the backend:

```bash
npm run dev
```

Backend: `http://localhost:5001`

### 2. Frontend Setup

Open a second terminal:

```bash
cd src/client
npm ci
npm run dev
```

Frontend: `http://localhost:5173`

The frontend proxies `/api` to the backend.

### 3. Optional Demo Data

Five sample calls in a "VoxGuard Demo" organization:

```bash
cd src/server
npm run seed:samples
```

## 🗄️ Migrating an Existing Database

If your database already contains calls from the single-tenant version:

```bash
cd src/server
npm run migrate:tenancy
```

This assigns all existing calls and violations to the "VoxGuard Demo" organization and drops the old global `callId` indexes. It deletes no data and is safe to run twice.

## 🔑 Environment Variables (`src/server/.env`)

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB connection string (Atlas URI in production) |
| `JWT_SECRET` | Production | Long random string (32+ chars). Server refuses to start in production without it |
| `CLIENT_ORIGIN` | Production | Your frontend URL (e.g. the Vercel URL). Used for the Origin check and invitation links |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | First start | Creates the Super Admin if none exists |
| `SUPER_ADMIN_NAME` | No | Display name for the Super Admin |
| `GEMINI_API_KEY` | No | Without it, no call can be confirmed `safe` (they become `needs_review`) |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash-lite` |
| `INVITATION_TTL_HOURS` | No | Defaults to 72 |
| `PORT` | No | Defaults to 5001 (Render sets this itself) |

**Important:** Never commit `.env` files. Only `.env.example` (placeholders) is tracked.

## 🌐 Deployment (Vercel + Render + MongoDB Atlas)

The browser only ever talks to the Vercel domain. Vercel forwards `/api/*` to Render (see `src/client/vercel.json`), so login cookies are first-party and no CORS setup is needed.

### 1. MongoDB Atlas (Database)

- Create a free cluster and a database user.
- Under Network Access allow `0.0.0.0/0` (Render's IP addresses change).
- Copy the connection string and add `/voxguard` as the database name.

### 2. Render (Backend)

- New → Blueprint and select this repository (it reads `render.yaml`), or create a Web Service manually.
- Root directory: `src/server`
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Set the environment variables above.
- `CLIENT_ORIGIN` is your Vercel URL, which you can set after step 3.
- The Super Admin is created automatically on first start.

### 3. Vercel (Frontend)

- Import the repository.
- Set Root Directory to `src/client`.
- In `src/client/vercel.json` replace `REPLACE-WITH-YOUR-RENDER-SERVICE` with your real Render hostname and commit it.

### 4. Configure Frontend Origin

Set `CLIENT_ORIGIN` on Render to your final Vercel URL (no trailing slash) and redeploy.

### 5. First Login

Sign in with the Super Admin account, create an organization, and send the invitation link to its first admin.

**Deployment Notes:**
- Render's free tier sleeps when idle, so the first request after a pause can take about a minute.
- Invitation links are shown once in the UI and must be sent manually (there is no email service yet).

## 🧪 Tests

Run the test suite from the backend directory:

```bash
cd src/server
npm test
```

The suite covers the rule engine, the Zod schemas, and an integration suite that runs the real API against a throwaway MongoDB database (login, logout, lockout, invitations, role permissions, cross-organization isolation, deactivation, and call analysis).

It needs MongoDB; set `MONGODB_URI_TEST` if it is not at `mongodb://127.0.0.1:27017`.

Tests never call the real Gemini API.

## 👨‍💻 Author

**Avishi Tripathi**

- GitHub: [@avishitripathi](https://github.com/avishitripathi)

## ⭐ Contributing

Contributions, issues, and feature requests are welcome.

If you find this project useful, consider giving it a ⭐ on GitHub.

## 📄 License

This project is intended for educational and portfolio purposes.