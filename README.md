<div align="center">

**English** | [Português](README.pt-BR.md)

# Nexus Academic

**Research, Development and Innovation project management for an academic environment.**

</div>

Nexus Academic is a full-stack platform for managing research projects, student proposals, skills, participation requests, project members, timelines and notifications at FATEC Pompéia.

## Architecture

```mermaid
flowchart LR
    U["Users"] --> W["React + tRPC Client"]
    W --> A["Express + tRPC Server"]
    A --> S["Authentication + RBAC"]
    A --> O["Drizzle ORM"]
    O --> D[("Relational database")]
```

## Project goals

- Demonstrate a modern full-stack TypeScript application
- Connect a React frontend to an Express and tRPC backend
- Model relational academic workflows through Drizzle ORM
- Support student, professor and administrator roles
- Represent a complete academic R&D and innovation workflow

## Main capabilities

- User registration and authentication
- Professor project management
- Student proposal submission and review
- Skill and project-member management
- Participation requests and approval workflows
- Timeline events, project tasks and notifications
- Role-protected dashboards and administration routes

## Technology stack

| Layer                   | Technologies                                            |
| ----------------------- | ------------------------------------------------------- |
| Frontend                | React 19, TypeScript 5.9, Vite, Wouter and Tailwind CSS |
| Components and data     | shadcn/ui, Recharts, TanStack Query and tRPC Client     |
| Backend                 | Node.js 22, Express and tRPC Server                     |
| Data                    | Drizzle ORM with relational database support            |
| Validation and security | Zod, bcrypt, jose and secure session cookies            |
| Quality                 | Vitest, TypeScript checks and Prettier                  |

## Development approach

1. Set up the project with pnpm, Vite, React and TypeScript.
2. Design users, projects, proposals, skills and approval relationships in `drizzle/schema.ts`.
3. Build the Express and tRPC backend in `server/_core/index.ts` and `server/routers.ts`.
4. Implement local authentication and secure sessions in `server/auth-local.ts`.
5. Create public and protected frontend routes in `client/src`.
6. Share critical constants and types through `shared/`.
7. Validate behavior with Vitest and TypeScript checks.

## Main data model

The Drizzle schema includes:

- Users and user skills
- Professor projects and student proposals
- Required project skills and project members
- Participation requests
- Project timelines and tasks
- Notifications

## Authentication flow

```mermaid
sequenceDiagram
    participant U as User
    participant W as React
    participant A as tRPC API
    participant D as Database
    U->>W: Submit email and password
    W->>A: auth.login
    A->>D: Validate user
    D-->>A: User and password hash
    A-->>W: Secure session cookie
    W->>A: Protected request
    A->>D: Load session user
```

The backend enforces authentication through `protectedProcedure` and administrator authorization through `adminProcedure`. Frontend route protection improves navigation but is not the security boundary.

## Project and proposal workflow

- Professors create and maintain projects.
- Students submit project proposals.
- Professors and administrators review, approve or reject proposals.
- Approved proposals can be connected to official projects.
- Participation requests and project membership are stored in normalized tables.
- Dashboards expose indicators and pending actions for each role.

## Project structure

```text
nexus_academic/
|-- client/src/          # React + Vite frontend (pages, components, hooks)
|-- drizzle/             # Schema, relations and versioned SQL migrations
|-- server/
|   |-- _core/           # App factory, tRPC setup, auth/session, env, logger, mailer
|   |-- api/             # tRPC routers, one file per domain
|   |-- services/        # Multi-step business rules (transactions)
|   |-- db/              # Data access, one module per domain
|   `-- data/            # Common-password list (SecLists, MIT)
|-- shared/              # Code shared by client and server (constants, password policy)
|-- scripts/seed.ts      # Creates the first admin and base skills
`-- docs/decisions.md    # Security and product decisions
```

## Requirements

- Node.js 22 or newer and pnpm 10 (version pinned in `packageManager`)
- SQLite via libSQL (single file; run **one** server instance per database file)

## Setup

```bash
pnpm install
cp .env.example .env        # set JWT_SECRET (required in production)
pnpm db:migrate
SEED_ADMIN_EMAIL=you@fatec.sp.gov.br SEED_ADMIN_PASSWORD='a long unique passphrase' pnpm db:seed
pnpm dev
```

Public sign-up always creates students. Promote professors in **/admin**. The seed is the only way to
create the first administrator.

Production:

```bash
pnpm build
NODE_ENV=production JWT_SECRET=... pnpm start
```

## Commands

| Command                             | Action                                                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Development server (Express + Vite)                                                                              |
| `pnpm build`                        | Build the frontend and bundle the backend into `dist/`                                                           |
| `pnpm start`                        | Start the production build                                                                                       |
| `pnpm check`                        | TypeScript checks (app and tests)                                                                                |
| `pnpm lint`                         | ESLint (TypeScript, React Hooks, accessibility)                                                                  |
| `pnpm format` / `pnpm format:check` | Prettier                                                                                                         |
| `pnpm test`                         | Vitest: unit and integration tests on a real temporary SQLite database, incl. the authorization matrix           |
| `pnpm test:e2e`                     | Playwright end-to-end flows + axe-core accessibility audit against the production build (run `pnpm build` first) |
| `pnpm db:generate`                  | Generate a migration from schema changes (development only)                                                      |
| `pnpm db:migrate`                   | Apply pending migrations (`db:push` is an alias)                                                                 |
| `pnpm db:seed`                      | Create the first admin and base skills (idempotent)                                                              |

CI (GitHub Actions) runs install with a frozen lockfile, check, lint, format check, test and build, then the E2E job (Playwright + axe-core). Run `pnpm audit` before releases; fixes for vulnerable transitive packages live in `pnpm.overrides`.

## Deploy

See [docs/deploy.md](docs/deploy.md) (Docker image, Render blueprint, Railway, costs and limitations). Requires a host with a persistent disk; serverless platforms would lose the SQLite database.

## tRPC API overview

| Namespace         | Procedures                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`            | `me`, `login`, `register`, `logout`, `requestPasswordReset`, `resetPassword`                                                                            |
| `projects`        | `list`, `byId`, `create`, `update`, `delete`, `myProjects`, `addMember`, `removeMember`, `addSkill`, `removeSkill`, `addTimelineEvent`, `becomeAdvisor` |
| `projectApproval` | `submit`, `approve`, `reject`, `resubmit`, `listPending`                                                                                                |
| `studentProjects` | `create`, `submit`, `listMine`, `listPending`, `review`, `deleteDraft`                                                                                  |
| `requests`        | `create`, `listByProject`, `myRequests`, `allPending`, `review`, `delete`                                                                               |
| `projectTasks`    | `list`, `create`, `updateStatus`, `delete`                                                                                                              |
| `skills`          | `list`, `create`, `delete`, `mySkills`, `addToProfile`, `removeFromProfile`                                                                             |
| `dashboard`       | `stats`                                                                                                                                                 |
| `profile`         | `get`, `update`                                                                                                                                         |
| `notifications`   | `list`, `unreadCount`, `markAsRead`, `markAllAsRead`                                                                                                    |
| `admin`           | `users`, `updateUserRole`, `allProjects`, `createPasswordResetLink`                                                                                     |

Health check: `GET /healthz`.

## License

MIT - FATEC Pompéia Integration Project, 2026.
