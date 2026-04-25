![Panel docked on TrueAchievements](screenshots/example.jpg)
# TA Backlog Reminder

A personal focus panel is injected into TrueAchievements pages. Three editable fields — "this week", "fortnight", "online boosts" — auto-saved to `chrome.storage.sync` so they follow you across devices.

## Install (Edge, unpacked)

1. Open `edge://extensions.`
2. Enable **Developer mode** (toggle, bottom-left)
3. Click **Load unpacked**
4. Select this folder (`ta-backlog-reminder`)
5. Visit any page on `trueachievements.com` — the panel appears docked to the right edge

Same steps work in Chrome via `chrome://extensions`.

## Behavior

- Appears only on `*.trueachievements.com` (scoped via manifest `content_scripts.matches`).
- Three single-line inputs. No save button — typing triggers a 400ms debounced save.
- Collapse button tucks the panel into a thin vertical tab on the right edge; state persists.
- Data syncs across devices via your browser account (`chrome.storage.sync`, ~100KB total quota — plenty).
- Shadow DOM isolates the panel from TrueAchievements' own styles. No CSS collisions either direction.

## Customizing the labels

The three field labels live in the `FIELDS` array near the top of `content.js`:

```JavaScript
const FIELDS = [
  { key: 'thisWeek',  label: 'Games to play or complete this week' },
  { key: 'fortnight', label: 'Game Pass — focus until next fortnight' },
  { key: 'boosts',    label: 'Online boosts to do' }
];
```

Edit the `label` strings to whatever you want. Reload the extension in `edge://extensions` and refresh the TA tab. Don't change the `key` values — those are the storage IDs, and changing them detaches the field from any data you've already saved.

To run the panel on a different site, edit the `matches` pattern in `manifest.json`.

## Notes

- No network calls to TrueAchievements. Cloudflare bot protection is not in scope here — the extension only touches the DOM after the page has loaded normally in your browser session.
- No permissions beyond `storage`. No host permissions needed (content script's `matches` declaration handles scoping).
- Icons live in `icons/` and are referenced from `manifest.json`. The script that generated them is at the repo root (`make_icons.py`) — re-run it with Python 3 + Pillow if you change the design.

## Files

- `manifest.json` — extension manifest (MV3)
- `content.js` — the whole thing (panel markup, styles, storage, auto-save)
- `icons/icon{16,48,128}.png` — toolbar and store icons (generic gamepad, platform-neutral)
- `make_icons.py` — regenerates the icons from code (optional)
- `README.md` — this file
