# Product

<!-- impeccable:product-schema 1 -->

> Source: the approved spec `docs/spec.md` (approved 2026-12-10 by the owner after two grilling rounds). This file holds durable product truth only; the spec carries full behavior detail.

## Platform

web

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres, Auth, Storage, Realtime, RLS), Vercel Hobby. Monorepo: `apps/web` (public), `apps/admin` (admin, separate deploy), shared `packages/core` and `packages/ui`. Chosen by the owner (option A).

## Users

- **Viewers** — students, teachers and parents of Hat Yai Wittayalai Somboonkulkanya School (yorsor.ac.th). Mostly on phones, often outdoors around the courts or in class breaks, on mobile data, checking "where is my class team in the table" and "when is our next match / what was the score". No login.
- **Admins** — whitelisted teachers/students. Enter scores from a phone at the courtside during the match, manage teams, matches and points rules on phone or computer.
- **Super admin** — the owner (Narawit Luekhajon). Everything admins do plus admin whitelist, audit log, seasons.

## Product Purpose

A league-table and fixtures site for the school's internal sports competition: futsal (ม.ต้น, ม.ปลาย) and basketball (ม.ต้น, ม.ปลาย, หญิง), ~24 teams per division, ~120 teams total. League format (points accumulate), with byes, forfeits and admin-flagged eliminations. Success: viewers trust the table instantly and see results change live without refreshing; admins can record a result from the touchline in seconds; the site survives 1,000–2,000 concurrent viewers on the free tier. It is also the owner's portfolio piece, so it must look like serious, energetic sports work, not a template.

## Positioning

The school's own league, presented with the gravity of a professional league site, in the school's own colours and crest. Live from the touchline: the person at the court updates it and the whole school sees it.

## Operating Context

- Used in bursts: active during a competition, dormant between; a new season reopens it.
- Two separate sites: public (no login, no link to admin) and admin (Google sign-in restricted to `@yorsor.ac.th` + whitelist; fallback email OTP).
- Sport selector (sport tabs on dark ground with a yellow underline; division pills below) is shared by standings and fixtures, persisted in the URL.
- Match card: two rows (team A over team B), logo + name left, score right-aligned; green winner row, red loser row, light grey for draws; bye shows one green row with "ชนะบาย"; forfeit shows "ปรับแพ้" in the score slot plus a note.
- Match statuses: ยังไม่แข่ง / กำลังแข่ง (red pulsing dot, never the word LIVE) / จบแล้ว / เลื่อน.

## Capabilities and Constraints

- Points rules configurable per division (presets + custom). Defaults: futsal W2 D1 L0; basketball W1 L0, no draws.
- Standings columns: rank, logo+team, played (global toggle), W, D (hidden when no draws), L, GF, GA, GD, Pts, last-5 form. Mobile shows rank/team/played/GD/Pts first, horizontal scroll for the rest, rank+team sticky. Ranks 1–3 marked with a light-navy bar. Eliminated teams grouped at the bottom, faded, "ตกรอบ" instead of points, no rank number.
- Tie-breakers are provisional (points → GD → GF → head-to-head → shared rank).
- Every team has a logo (required) and a team colour. Long Thai team names must not break layouts.
- Free tier limits: Supabase Realtime 200 concurrent connections; fallback polling every 15s through CDN cache.
- Thai-only UI, except the brand name and the credit line. Thai dates in Buddhist Era (e.g. ศุกร์ 12 ธ.ค. 2569), 24-hour time, Asia/Bangkok.

## Brand Commitments

- Name: **YorSor-League** (exact spelling and hyphen).
- Colours pinned by the owner: navy `#103D7A` and yellow `#EDCF55`; supporting white / dark grey; green and red for win/loss; light grey for draws.
- School crest: `assets/school-logo.png` (transparent background, navy and gold trident-and-lotus emblem with a gold ribbon reading the school name) and `assets/school-logo.webp` (white background). Use as supplied; never redraw.
- Feel of standings/fixtures: like a professional football league site, but entirely in our own brand. Never use any real league's logo, typeface, name or imagery.
- Credit line `Created by Narawit Luekhajon` only at the bottom of the public home page, plain, unlinked, unobtrusive. No credit on other pages or on the admin site.
- Visual direction chosen by the owner: the category standard (professional football league site) played straight and executed at full craft in our brand. Craft bar: the major professional football league websites the owner referenced. Convention is the commitment; no smuggled quirks.
- Typeface wish from the brief: a modern, very legible Thai face (Kanit / Prompt / IBM Plex Sans Thai suggested by the owner).

## Evidence on Hand

- School crest files above. No real team names, team logos, schedules or results exist yet: all demo data is synthetic and must be labelled as sample data in seeds and mockups.

## Product Principles

1. The table is the truth: correctness and instant legibility beat decoration.
2. Courtside first: every admin action works one-handed on a phone with a bad connection, and never loses typed input.
3. Live without fragility: realtime when possible, graceful polling when not; the page always shows data on first paint.
4. School pride, pro gravity: the crest and navy/gold carry the identity; the craft says "real league".

## Accessibility & Inclusion

WCAG 2.1 AA contrast. Yellow `#EDCF55` is never body text on white. Win/loss never conveyed by colour alone (bold score, label or icon). Respect `prefers-reduced-motion`. Touch targets ≥ 44px on admin screens.
