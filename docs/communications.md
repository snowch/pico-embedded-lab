# Communications and integrated projects

The canonical C course now contains 58 complete starters and editable challenges across all 16 modules. Every starter and challenge executes an actual compiled ELF in the supported functional model. The GNSS and cellular labs use synthetic data and no live communications.

- GNSS: RMC checksum, truncated frame rejection, polling across scheduled chunks, fix status, UTC, and integer latitude. Chunks arrive after modeled instruction ticks, not UART bit times. No receiver is connected.
- Virtual modem: actual UART0 writes accumulate CR-terminated commands; deterministic responses implement AT, AT+CREG?, and lab-only AT+AUTH and AT+SEND. Registration, timeout, rejection, buffering, and successful acknowledgements are observable. The public practice token is **not** authentication or encryption on a real network.
- Integrated station: synthetic sensor sample and serial report; SPI volatile storage readback; synthetic fix gates a local practice session. The scope-like DMA exercise uses an SRAM sample fixture rather than physical acquisition. Audio/PWM and integer inference exercises are functional kernels, not hardware measurements or trained model evidence.

Physical follow-up: select a regional module and SIM only after checking current carrier bands, LTE-M/NB-IoT coverage, power-supply peak current, voltage levels and antenna requirements. Provision credentials outside source control; use authenticated encrypted transport, bounded retry/backoff, persistent offline storage, and consented locations. Verify actual receiver/module protocol, waveforms and power on the bench. No attached hardware, cellular network, real credentials, position, power or timing was used in these tests.
