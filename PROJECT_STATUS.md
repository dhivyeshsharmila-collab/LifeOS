# Project status (version 0.2)

## Done and tested in a browser or automated tests
Core modules from 0.1, plus: onboarding, Tamil (menu, headings, dashboard and common buttons), Documents with English
OCR and receipt totals, Automations with history, Insights (Life Balance, shutdown, goal conflicts,
declutter, patterns, Life Twin profile), Timeline and Achievement Passport, Life Graph, Decisions,
Time Budget, Shared Expenses, Contacts, Travel, Learning, Career, ICS import/export, admin and AI
server routes (tested with stand-ins), production server.

Version 0.3 adds the premium redesign: animated module-orbit login and lock screens, and a still frosted-glass app and dashboard. Animations switch off when the device asks for reduced motion.

## Written but not tested against the real service
Supabase sign-in and sync, Admin user list, Google Calendar, Gmail and Drive, Gemini chat and task
breakdown. Tamil OCR. PDF reading. Browser notifications.

## Limits
- Automations run only while the app is open (no background push).
- Calendar sync does not push later edits or deletions of already-sent events.
- Uploaded files stay in one browser; only their extracted text syncs.
- Many Tamil form labels and descriptions are still English.
- Day Architect and built-in assistant are rule-based. One `records` table holds all data.
- Admin user list shows up to 200 users.

## Pending
Landing page, email-verification screen, MFA, background jobs and web push, webhooks, pgvector
and semantic search, subtasks and dependencies, CSV import, custom dashboard layouts, offline mode,
normalised tables, accessibility audit, load testing, GitHub repository, deployment.

## Next task
Connect real Supabase and Google credentials and verify those features end to end.
