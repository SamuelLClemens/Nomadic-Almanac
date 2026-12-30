# Handoff: 2026-12-30 (design and build method, docs only)

## Shipped
- `docs/design-method.md`, one read-map line in `docs/PLAYBOOK.md`, one backlog entry in `docs/IDEAS.md` | `docs/design-method` | https://github.com/SamuelLClemens/Nomadic-Almanac/pull/209 (open, not merged)
- Outside the repository: two design rows in the tool belt; lesson and idea notes in the vault.

## Verified
- Local, 2026-12-30: all `scripts/test_*.py` and `check_update_delivery.py` 0 failed; secret scan ok (tree and history); no em dash in the diff. No release bump (docs only).
- CI on the first push: `guard` and `guards` passed; `scan` and `smoke` were still pending when this was written.

## Unbuilt ideas
- chat: local_f34ea30d-ff51-44b5-9a38-049c95b6e1f6
- A voice file built from the owner's own words, for posts and site copy.
- Use the eight-point grade and one batch of fixes by intent in the next design slice (not tried yet).
- Try the failing-check-first habit (obra/superpowers, read only).
- Almanac access gaps, found by counting lines, not checked on screen: no solid fallback for blur under reduced transparency or raised contrast; one press style; map flights may ignore reduced motion.
- Not checked from one video: 20 of its 25 plugins, and Google "Elephant Goldfish".

## Not done / known issues
- Carried from 2026-12-28, not re-checked:
  - With no passport the city popup shows an empty "Visa requirements" heading.
  - The Time zone line jumps a little at 1440 px when the Holidays section above History appears or goes.
  - `data/safety.json` has no read date until `scripts/update_safety.py` runs; Traveller guide and safety index have no named source.
  - The precached files are at the byte ceiling (`test_byte_budget.py`).
  - Release 131 city rating and releases 129, 130 not proven on screen; no real iPhone.
  - Six visa pages (JP, TR, ZA, MA, PH, TH) to open by hand; random rows to check.

## Playbook changes
- Read map: `docs/design-method.md` for design, UI or motion work.

## Open decisions (need the owner)
1. Safety layer wording (D5): `docs/PLAN.md` says signed, the vault note says it still waits | recommended: the owner reads the wording and settles it.

## Next session prompt
> Model: claude-sonnet-5-6. Effort: medium.
> Open in: the Nomadic Almanac project folder.
> Read CLAUDE.md and docs/HANDOFF.md. Merge PR 209 if CI is green ("Merge and clean"). Then, only at the Almanac's turn in the queue, reproduce the access gaps above on screen at 375 px and fix the confirmed ones.
> Done when: PR 209 is merged and each gap is shown fixed or shown not to exist. Out of scope: new features.
