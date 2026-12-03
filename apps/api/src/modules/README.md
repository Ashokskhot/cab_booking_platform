# Feature modules (planned — not implemented yet)

This directory is reserved for the domain modules of the modular monolith.
Each module is self-contained: a `*.module.ts`, a `*.controller.ts` (HTTP only),
and a `*.service.ts` (business logic). Controllers must never contain business
logic.

Planned modules (implemented in later phases):

- `auth` — authentication & authorization
- `users` — platform users
- `drivers` — driver profiles & availability
- `vehicles` — vehicle registry
- `travel-companies` — B2B company accounts
- `bookings` — ride bookings
- `dispatch` — driver/vehicle assignment
- `tracking` — live trip tracking
- `notifications` — user notifications
- `payments` — payments & billing

When adding a module, register it in `src/app.module.ts` `imports`.