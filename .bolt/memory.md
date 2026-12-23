# Project memory

## Product intent & audience

- Case-opening game (web app) with user accounts, authentication, case openings, contracts, ranks and experience progression
- GitHub repository import feature exists (role unclear — see open questions)
- Russian-speaking user; UI copy and communication in Russian
- Game tied to ZOMBIX economy; deposits/withdrawals via tickets through agent @GGZMB, currencies: gold / rubles / stars
- Subscription plans (PLUS / PREMIUM / MAX) part of product offering

## Brand personality & voice

- Russian-language UI; direct, task-oriented communication
- Branding: «GGZOMBIX» logo used as central splash/loading element
- Pixel-style styling for game-result windows, tab switchers and buttons

## Visual design & UX direction

- Vite + React + Tailwind, Lucide React icons, `@/` path alias (per `.bolt/prompt`)
- Dark theme; logo assets are opaque, suited to dark backgrounds
- Splash screen: central GGZOMBIX logo with running (marquee) line and smooth fade-out
- Cases use roulette/spin scroll animation; item cards show rarity via colored frame and label
- Farm case batch opening: «Открываем кейс» window shows rewards one by one with ordinal number and earnings; batch options 10 (default), 20, 30, 50, 100 — no roulettes in batch mode; batch exclusive to farm case
- Contract screen: chance bar with green win-zone ring/strip; custom amount input («Своя сумма») synced with presets; nominal chance cap 90%; spinning arrow is a clean triangle
- Empty-inventory contract UX: regular contract page with empty selection, hint under list, select button inert
- Rank UI: rank windows and upgrade popups; rank images («Абсолют», «Вершина») keep natural proportions — never stretch
- «Лучшие» screen: two pixel-styled tabs «По тратам» and «По рангу» (top-20 XP); clicking a player opens profile modal
- Counter label pattern: «Бесплатный кейс через N открытий»
- Registration form: consent checkbox required for signup, hidden on login; terms link opens full terms modal (sections 1.0–6.0)
- Profile: emoji picker grid in editor («Без смайлика» option); compact emoji next to nickname
- Profile frames: бронзовая, серебряная, золотая, элитно золотая, алмазная; selection persists, legacy keys supported
- Subscription plan selection: text-only buttons — Plus со звездой, Premium с алмазом, Max с короной; no plan images in the selector. Plan image only inside selected-plan view; compact user-supplied Premium image left of profile opens the selector on click.
- Nickname color feature (subscription-gated): color section appears only with active Plus or higher; without subscription nickname stays white. Premium adds shimmering plus «Радужный» option; Max adds effects. Color persists server-side.
- Max-tier nickname effects: no rectangular plate behind nicknames, no `filter`/shadow on the text itself. Effects built from blurred/cloned text copies so glows follow letter shapes. Particles emanate in all directions, dissolving within ~1 second. «Горящий» — pulsing yellow-orange-red flame glow plus fire particles; «Космический» — star gradient letters, soft breathing blue-violet glow, particles in nickname color.
- General rendering rule: no rectangular background/plate behind nicknames; glows/particles built from blurred/cloned text copies.
- Main button style (per user's reference image): unified winter pixel look — blue pixel background, icy snow-capped top edge, dark 3D frame, small bottom shadow (pixel-panel effect), soft hover glow. Red/danger buttons keep red color scheme via text/border but share the winter pixel structure. Functionality and hover states unchanged.

## Decisions, constraints & rationale

- Access key window removed — game opens directly
- Case guarantee: free opening of same case when counter fills (no expensive-prize promise, per terms 2.0)
- Server-side reward weights for break-even and expensive items reduced (economy protection)
- Contracts: displayed chance up to 90%, real server-side win chance capped at 70% (dual-chance model, nominal figure shown everywhere)
- Rank order: Платина, Титан, Мастер, Грандмастер, Элита; top ranks «Абсолют» и «Вершина»
- XP rules: deposit = 100% of amount, case opening = 25% of case price, contract creation = 50% of deposited sum
- Gold rewards for rank achievements removed server-side and in UIs; displayed reward values display-only
- «Спасение при проигрыше» system and improved-item renaming preserved through rank edits
- Farm case: server batch limit 100; regular cases capped at 3 openings; expansion only for farm case
- Withdrawal in gold only for server #1 (servers #2–3 unsupported); NFT gifts / non-ZOMBIX resources not accepted
- Sanctions per terms: fake tickets → 14-day ban (escalating), bypassing restrictions → 30 days/permanent, promo resale → neutralization, temporary bans restorable via paid «налог»
- Rank/limit and gated-field changes require coordinated client, server validation, and DB allowed-values updates; verified by TypeScript build + server deploy
- Lesson (nickname color/effects): subscription-gated server-backed fields require a server deploy — otherwise client saves but server never returns it. Fire/cosmic enforce Max gate on both client and server
- «По рангу» tab refreshes on tab switch / spending changes, not live
- Authentication requirements referenced in existing instructions; keep using secure storage — never store real credentials/tokens in memory

## Open questions & assumptions

- Backend platform/database stack unspecified
- Authentication mechanism not confirmed
- Whether GitHub repo import is primary or secondary surface is unclear
- Rarity color palette not explicitly specified (inferred per-item colors)
- Full rank ordering below Платина not confirmed
- Whether frame availability should later be tied to rank/progression (currently open to all)
- Whether the 70% real-chance cap should be surfaced transparently (currently hidden behind nominal 90%)
- «Достижения» tab empty — future content unconfirmed
- Subscription tier perks beyond known ones; purchase flow details unspecified
- Whether user's nickname color issue is resolved after server deploy (awaiting confirmation)
- User approval of latest Max nickname effects — awaiting feedback after Ctrl+F5 refresh
- User approval of the new winter pixel button styling — awaiting feedback