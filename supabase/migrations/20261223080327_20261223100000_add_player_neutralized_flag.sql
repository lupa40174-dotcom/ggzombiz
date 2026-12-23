/*
# Add neutralized flag to players

1. Modified Tables
- `players`: new column `is_neutralized` (boolean, NOT NULL, default false).
  When true, the player can still browse the app, but the game server rejects
  case openings (regular, farm and free cases), contract creation and
  deal-ticket creation. Unlike a ban, the account itself keeps working.

2. Security
- No RLS changes: the column is only read/written by edge functions running
  with the service role. A defensive table-level SELECT grant for service_role
  is re-asserted below (table-level grants automatically cover new columns).

3. Notes
- Admin edge function "neutralize" / "unneutralize" actions toggle this flag
  per player found through a deal ticket.
*/

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS is_neutralized boolean NOT NULL DEFAULT false;

GRANT SELECT ON public.players TO service_role;