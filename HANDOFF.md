# Codex handoff

This is the editable frontend for 琴序, a D3.js practice tool for a classical pianist learning chord symbols and accompaniment. Keep the Chinese UI, the four-column desktop comparison, and the quick path to left-hand-only practice.

The published frontend snapshot is from commit `333a9efe4e9d0f5c18d168b0a2a2c4bc197dc8e8`. The runtime files in `dist/` were compared against the deployment archive. The helper scripts, tests and generated offline copy travel with this ZIP. The original hosting configuration is omitted. The app can be served by any static host with HTTPS for microphone use, or on localhost for development.

## Where to work

| File | Responsibility |
| --- | --- |
| dist/index.html, dist/style.css | Controls, responsive layout, print styles, and script load order |
| dist/music.js | Symbol parsing, spelling, inversions, hand-specific note sets and suggested fingerings, nearby voicing selection |
| dist/patterns.js | Accompaniment catalog, shared event lists, SVG pattern notation, per-event keyboard highlighting |
| dist/app.js | D3 keyboards and original voicing comparison, transport, synthesis, editing, local state, initialization |
| dist/ear.js | User-initiated capture, calibration, note matching, step advancement, feedback overlays, cleanup |
| dist/pitch.js | Windowed spectrum, harmonic rejection, reference tuning and multi-frame stabilization, independent of target notes |
| dist/glyphs.js, dist/d3.min.js | Embedded SVG glyphs and D3 v5.9.2, including the D3 v5 event API |
| tools/ | Loopback server and standalone HTML exporter |
| tests/ | Dependency-free Node checks with a synthetic audio source and simulated UI controls |

The browser scripts share classic script scope. The order in the HTML matters. Use the provided server from the project root, then run `node tests/run.cjs` after a change. Do not edit the generated HTML as the primary source.

## Invariants

- Scientific pitch notation uses C4 = MIDI 60. Each note has a spelled name, octave, MIDI number and harmonic role. Keep role colors consistent across inversions.
- Two-hand mode adds a separate bass for triads and four-note chord types. For types with five or more notes, split the actual pitches across staves using `cut` and `refCut`. In these cases `low` is null. In left-hand mode the full voicing normally moves down an octave. A slash fixes the lowest pitch and may add a non-chord tone.
- The 26 chord types and 17 root spellings include dominant, major and minor extensions through the thirteenth. Superscript numerals and a caret before the extension normalize to the plain number. Use maj, M or Δ for major-seventh quality. This is a teaching model of full stacks. It does not infer jazz omissions or altered tensions.
- `compactChord` sets the inversion and pitch pool. `arrangement` applies global layout, per-chord shape or a manual selection, then adds any needed octave doublings. `cur` is an ordered pitch array. `cf` contains suggested fingers, which can repeat for moving hands. The sequence 123432 references one-based key positions. Left-hand C in open position gives MIDI 48 55 60 64 60 55 and fingers 532123.
- `readOrder` parses digits 1–8, chords in brackets, and up to 16 attacks. `rhythmsFor` maps attack count to meters, subdivisions and repeats. `setPattern` updates the required slot count. Each timed event feeds the SVG score, keyboard highlight, audio scheduler and listener. Grouped figures may require rolling or splitting across hands. Fingering is heuristic.
- `tests/custom.cjs` covers intervals, extensions, inversions, event ordering, hand allocation, finger labels, and meter math. `tests/listener.cjs` simulates note-by-note matching of the open example and all seven tones of C13.
- `phrase(model, kind)` produces the note events for notation, playback and grading. For left-hand C waltz the MIDI lists are `[48]`, `[52,55]`, `[52,55]`. A sustained second beat must not also count as the third beat.
- Fixed patterns use one chord per measure. Switching back to block mode restores the earlier flexible meter and division. Timing is in quarter-note BPM. For new subdivisions, review the scheduler as well as the renderer.
- Keep microphone access opt-in. Raw input is transient and never uploaded. Only numeric calibration values and practice settings use localStorage. Close tracks on stop, navigation and tab hiding. Pause grading during app playback.

## Bass and slash notation

- `scoreReading(m)` uses all scheduled attacks in one group, including extra left-hand bass notes. Unused slots never supply the minimum. Keep the original symbol independent of the displayed slash chord so changing hands or editing a voicing stays reversible.
- `bassReading(m,tones)` sorts MIDI pitches and compares the lowest pitch class to the spelling of every chord degree. The reference and inverted formulas use the standard stack with a single copy of each degree. The actual formula keeps octave doublings. An outside bass has no inversion number.
- `harmonyBox` shows the comparison and the expanded pitch/interval breakdown. `detectedChord` in the listener waits for a full set of chord pitch classes. It checks the selected chord type only. Exact note and octave grading remains separate. `tests/bass.cjs` exercises all defined roots, types and inversions. `tests/listener.cjs` uses a synthetic C/E against an expected C.

## Next useful device checks

1. Test C4 calibration with a real piano on the target laptop. Check the mute switch, correct input device, denial recovery, and that stopping releases the browser mic indicator.
2. Try the left-hand C waltz without pedal. Deliberately play E3 + F3 for beat 2. Look for the check on E3, cross on F3 and missing G3. Correct it and strike the dyad again on beat 3.
3. Compare block chords with octave doubling and with different mic positions. The detector estimates sounding pitches from C2 through C7. Harmonics, room noise, soft high notes, sustain and repeated attacks can affect detection. A synthetic C4 + G4 + C5 test can lose C5 to harmonic rejection. Sequential mode is the current fallback.
4. Recheck a narrow phone screen and a landscape printout after layout changes. Exercise the full four-card desktop view, hidden-answer quiz, slash bass and black keys.

A useful starting request for Codex is “Read README.md and HANDOFF.md, run the checks, then start the local server so I can try microphone calibration with my piano.”
