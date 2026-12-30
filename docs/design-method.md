# Design and build method

Added 2026-12-30 at the owner's request, from links the owner sent. Read it before a design slice.
`docs/DESIGN.md` (brand, first screen, control rules) wins where the two differ.
This file adds method only. It does not reopen feature work ("fix and check only", 2026-12-25).

## 1. Website method (one video by Metics Media, ESTIMATED)
1. Brief first: who it is for, the look, the sections. Claude asks its clarifying questions before building.
2. References: 3 to 5 screenshots of sites that show the wanted feel. Match the style, never copy.
3. Grade the page on eight points, each strong, mixed or missing, with the reason: point of view,
   typography, colour, hierarchy, imagery, motion, mobile, speed and finish.
4. Ask for one batch of fixes by intent ("more expensive, not busier"), then approve it as a whole.
5. Walk the page section by section. A flat section gets at most one quiet movement.
6. Copy: fewer adjectives, concrete words. Run `unslop` on text that ships.
7. Design the 375 px screen on purpose: what hides, what tightens, what resizes.
8. When a fix fails, say what happened and what was expected, then reproduce it on the real screen.

## 2. Motion and feel (from the `apple-design` skill)
Source: github.com/emilkowalski/skills (MIT), `skills/apple-design/SKILL.md`, read 2026-12-30.
Not installed. It is one author's reading of Apple's design talks, not Apple's own rules.
- Show feedback on press (`:active`), not only after release.
- Anything a finger can drag follows it 1:1 and can be grabbed again mid-motion. No input lock.
- A panel leaves the way it came in, and grows from the control that opened it.
- Bounce only after a flick or throw. Otherwise settle without overshoot.
- Animate `transform` and `opacity` only.
- `prefers-reduced-motion`: cross-fade or nothing in place of slides and zooms. This includes map moves
  made in JavaScript, which CSS does not reach.
- Blurred surfaces need a solid fallback for `prefers-reduced-transparency` and `prefers-contrast: more`.
- Large text: tighter line height and letter spacing. Body text: letter spacing near 0.
- Every screen answers: where am I, where can I go, how do I get out.
- Name controls for what they hold. A control that needs explaining is in the wrong place.
- Confirm only actions that destroy something. Offer undo for slips.

## 3. Before adding an outside skill, plugin or tool
- Read its files first. Check licence, last change and what it runs. Star counts prove nothing about safety.
- Prefer copying one idea over installing. An install needs the owner's yes.
- A video's claim is ESTIMATED until three sources agree.

## 4. Working habits worth keeping
- For a fault: write the check that fails first, see it fail, then fix (idea from obra/superpowers).
- After a batch, grade the result again with the same eight points.
