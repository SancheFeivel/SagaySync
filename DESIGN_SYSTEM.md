# SagaySync Design System

Source of truth: `src/lib/theme.ts`. Reference tokens, never raw numbers or hex values.

## Principles
- Calm and quiet. If an element can go without losing meaning, remove it.
- **Yellow means "act here / look here".** Allowed on: the + button, Follow, NEXT, "N new" badges, Postponed / Pinned / Scheduled tags. Nowhere else.
- One card surface for the whole app (`CARD`): white, hairline border, soft shadow. Tinted surfaces (`C.soft`) are for secondary groupings only. A card that belongs to a group adds that group's faint corner wash (`orgSurface`, see Group colors).
- Every tappable thing gives touch feedback (`PRESSED`, or `PRESSED_ROW` for full-width rows) and is at least `MIN_TAP` (44) tall.

## Color (`C`)
| Token | Use |
|---|---|
| `navy` / `navy2` | Primary text, buttons, selected states / secondary navy, icons |
| `yellow` | Action and attention only (see above) |
| `bg` / `card` / `soft` | Page / card surface / tinted surface and badges |
| `text` / `muted` / `grayText` | Body / secondary / text on gray tags |
| `border` / `divider` | Hairlines / dashed and in-card dividers |
| `fieldBorder` | Outlines of text fields, date fields and switches when off (3.61:1 on white; `border` is too faint for controls) |
| `danger` / `dangerSoft` / `dangerText` | Errors on white / red tint / red text on the tint (Deadline, Cancelled tags and banner; 5.45:1) |
| `star` | Filled rating stars (amber is too light on white) |
| `ok` / `okSoft` / `okText` | Published status |
| `warnSoft` | Postponed banner |

Pure white (`#fff`) is still written inline for switch thumbs, button text and the toast icon.

## Group colors (`useOrgTone`, `src/lib/orgTone.ts`)
Every group has one color so a post, event or page shows at a glance who it's from.
- Taken from the main color of the group's picture (worked out on the phone once per picture version and saved). A group with no picture, or a gray one, gets a color from `PALETTE` in `src/lib/color.ts` by its place in id order.
- The color is pulled into a calm, readable range, then gives four tones: `ink` (bars, letters, small text; always ≥ 4.5:1 on white), `soft` (letter badges, date boxes, the group page band, the ring around the group's picture on pinned cards), `wash` (start of the card corner wash) and `line` (border).
- Where it shows: the corner wash and border on post, event and group cards (`orgSurface`), letter badges and date boxes, the calendar day-view bar, the group page header, and the thin ring around the group's picture on pinned cards (the pinned card itself stays navy). Officer and admin screens use it too: post rows (`ManageRow`, with the kind icon in `ink`), the officer's group chip and Picture and banner card, the admin Groups list, and active officers' rows.
- Keep it a hint, not a theme. Titles, body text, buttons, tags and the tab bar stay navy, gray and yellow. Holidays keep their gray bar so they read apart from group events.

## Type (`TYPE`)
`caption 12` · `small 14` · `body 16` · `title 18` · `h3 22` · `h2 26` · `h1 30`
- Weights: **600** and **700** only. **800** is reserved for tags and badges.
- Headings use `SERIF` (Fraunces 600/700). Body text is Atkinson Hyperlegible Next (400/600/700/800), set automatically.
- Always import `Text` from `lib/Text.tsx`, never from react-native. It turns `fontWeight` into the matching font file, because Android ignores `fontWeight` on custom fonts. `TextInput` and the tab bar labels set `SANS` / `FONT.sans600` themselves.
- Fonts load in `app/_layout.tsx`; the splash stays up until they are ready.

## Spacing (`SP`)
`xs 4` · `sm 8` · `md 12` · `lg 16` · `xl 20` · `xxl 24` · `xxxl 32`
- Screen side padding is `PAD` (= `SP.xl`).
- Sections are `SECTION` (= `SP.xxxl`) apart (one exception: on Home, Coming up sits `SP.xxl` under the pinned card, `SP.lg` under its dots, to stay high on the screen), and a section's label sits `SP.md` above its own content, so a label always reads as part of what's below it. Measure the gap you see: a label row that holds a link is 44 tall (the tap area), so subtract the empty space around the label (see `HEAD_INSET` in `StudentHome.tsx`).
- Side-scrolling card rows keep `SP.md` of room under the cards, so the row's edge doesn't cut off their shadow.
- Gaps under 4px are optical tweaks and exempt.

## Radius (`R`)
`sm 8` (tags) · `md 14` (buttons, fields, tiles) · `lg 20` (cards) · `xl 24` (hero cards, toast) · `pill`
- A nested radius is the parent's radius minus its padding (e.g. Segmented items: `R.md - SP.xs`).

## Icons (`ICON`)
`sm 16` inline · `md 20` rows and fields · `lg 24` navigation and header actions
- Exceptions: empty/error illustrations (40), the + glyph (32), rating stars (32).

## Components
- `Card`, `Tag`, `Pill`, `Segmented`, `Button` (primary / yellow / ghost / danger), `Input` (pass `right` for a control inside the field), `AppSwitch` and `SwitchRow` (the only switch styling), `Monogram` (the group's picture, or a letter badge in the group's color when it has none; `inverted` = white badge on soft surfaces), `GroupHeader`, `Eyebrow`, `PageTitle`, `Empty`, `Skeleton`, `Gate`, `Toast`.
- Group pictures are rounded squares (radius = 30% of the size), never circles, so groups don't read as people. They always go through `Monogram`, so every place that shows a group gets the picture.
- Banners appear only in `GroupHeader` on the group's page (3:1, full card width), never in lists or feeds. The banner's lower part fades into the group's soft tone, and a blurred copy shows faintly behind the name, so there's no hard edge. With no banner the header is one wash of the group's color, strongest at the top, with the decorative ring. Header buttons are see-through circles (40px, 48px tap area): dark with a white icon over a banner, light with an icon in the group's color on the wash.
- `Empty` always gets an icon, and an action when there is a next step (for example "Browse groups" on an empty Following feed).
- `Screen` caps content at `CONTENT_MAX` (640) and centers it, so tablets show a phone-width column.
- Loading uses `SkeletonScreen`, shaped like Home (date line, pinned card, event cards, list rows).
- Pinned cards are the one navy surface on Home: a notice with a stub. The top holds the group's picture (36px, white, ringed in the group's soft tone), its name, a white Fraunces title and a 2-line body; behind them, the shell from the app icon (`assets/images/shell-mark.svg`, the icon's own paths in white) at 9% opacity, 170px wide, tilted 20° to the left on the card's right side, with only its bottom tip cut off by the dashed line. A dashed line separates the stub, which shows a linked event's "DEC 2" chip plus day, time and venue on one line, or "Posted …" and Read →. No PINNED tag: the carousel's place at the top already says it. The Read arrow is the only yellow. All cards share one fixed height (about 225px, growing with the phone's font size), so the first announcement on Home shows without scrolling. Text on navy: white, or white at 85% / 72% / 60% (all ≥ 6.4:1).
- Category tags show only for Reminder and Deadline; Announcement is the default and stays unlabeled.
- Tabs other than Home use `PageTitle` as their header; Home keeps `AppHeader`.
- Calendar day states: today = navy fill; selected = navy ring; holiday = soft gray tile with a bold gray number; event = one dot.

## Naming
Use **Groups** for student organizations everywhere in the UI.

## Not yet designed
Dark mode (the app is light-only; `userInterfaceStyle` is set to `light`), branded splash screen and app icon (the icon is the shell-and-calendar mark; the splash still needs it), remaining empty-state illustrations.

## Accessibility
- Tap targets are at least 44px.
- Cards and event rows carry a spoken label (title, group, and for events the date and time) so screen readers don't read every tag and icon.
- The toast is a polite live region; switches have labels.
