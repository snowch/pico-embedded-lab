# Learner action audit (#40, #29)

The source review started from deployed main `fb8a2b4b34a4e76e044931062a84bdc5c288c9dd`. See the [73 individual actions, exact starter fragments, labels and concept paths](evidence/challenge-source-audit-fb8a2b4.json). The action/evidence text is authored for each lesson; the hint is the same unique edit already used in execution-based regression (not a new source-matching grader). The starter line is optional navigation context, never a requirement on an edited draft. Scope-buffer now labels its return as an ADC quantity because the challenge intentionally changes the calculation from span to maximum.

## Learner workflow

1. Predict, build and run the starter to see actual model evidence.
2. Read the action after the observed state; optionally open its exact-edit hint.
3. Return to the specified visible editor. The navigation control focuses and scrolls to a unique starter fragment if still present; it never changes source or selects a replacement.
4. Make the edit, build and run again; compare the named observation(s) and interpret the change.
5. Check challenge only when the program has reached its model hold loop. A code/input change invalidates previous assessment; a build/run request, fault, or incomplete run explains why checking is unavailable. Model input controls still support stepping with a changed value; rebuild before assessing.
6. The four original assembly experiments use manual observations, not automatic checks.

The preserved [592 configuration geometry evidence](evidence/main-visual-10852c2.json) belongs to merged main `10852c24a4e2879e05e7713c5dddbf52ec2fa34e`, before this change. The persistent Playwright matrix repeats these checks for the home and all 73 screens across 320, 390, 820 and 1440 CSS px, both light/dark, now with challenge hints expanded. Screenshot and JSON attachments are CI evidence. The all-course cold offline test now reads the visible hint, edits the real editor, verifies stale assessment and executes the changed program, then builds a separate physical candidate. Representative learner tests cover navigation, draft preservation, failed/successful assessment, PIO and Thumb editing, and manual assembly guidance.

These are source, browser layout and software execution checks, not an assertion of pedagogical effectiveness, complete accessibility, calibrated simulation, or observed physical Pico 2 behavior. Connected-board testing remains NOT TESTED/final under #24.

## #42 follow-up

Historic evidence above remains tied to its exact source commit. The [expanded 77-action source audit](evidence/challenge-source-audit-m42.json) records the proposed foundation starter source hashes and named observations. The persistent regression now covers 77 offline pairs and 624 layout configurations.
