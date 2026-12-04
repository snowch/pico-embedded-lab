# Pico #77 — actual published Pages verification

Deployment merge SHA: `7308ee4bc2179ac1cdf127f17d2fd30f0290bc3f`.
[Exact deployed main CI and Pages deployment](https://github.com/snowch/pico-embedded-lab/actions/runs/47401679684) success.

The published `shared/shell.mjs` SHA256 is `64b3379033c3d39c8608db4474d8b478c89d9b8f87fce7a4e5e20838d46e18b6`, matching the merged source byte-for-byte.

Actual fresh Chromium contexts against https://snowch.github.io/pico-embedded-lab/:
- Home and introductory lesson 320/360/390/820/1440 CSS px, light/dark: all 20 route/viewport/theme pairs passed, exact viewport scroll width and 48px controls.
- Homepage intentionally has Offline and Theme, no code runner; lesson has one-line Code runner with neutral badge.
- Actual C build returned 0x0000002a with ready tick; stepping retained ready and local paused text. Assembly, ARM and firmware routes expose the runner.
- Actual 390px dark touch Offline preparation verified release `9d33f585` (16 MiB); fresh offline reload and actual disconnected C build returned 42, Offline saved and runner ready.
- No app or main-source modification; no physical-device or board claim.

See raw verification.log and screenshots in this directory. This evidence-only branch does not change the published site. Publication acceptance and issue closure remain owner actions.
