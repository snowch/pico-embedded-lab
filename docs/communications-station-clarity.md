# GNSS, cellular replay and station learner audit (#56 / #29 / #9 / #10)

Exact deployed base `78593b2f39e0c82a5c87a0457852d4405f60d01e` ([main CI / Pages](https://github.com/snowch/pico-embedded-lab/actions/runs/47127596273)). The [14 original code maps, predictions and starter/edit hashes](evidence/communications-station-clarity-m56.json) extend the shared starter guide without modifying executable source, challenge edits, model, fixtures, hardware profiles or candidate paths.

| Lesson | First-use explanation | Actual functional observation |
|---|---|---|
| GNSS checksum | Bounded buffer, frame delimiters, hex and XOR | Accepted/rejected counts and queued bytes |
| GNSS boundary | CR/LF completion, partial tail | Complete frame count vs comparison |
| GNSS stream | Bounded polls, retained state, delayed chunks | Accepted frame and actual RX queue remainder |
| GNSS fix | Comma fields and A/V practice status | Selected status count and queue |
| GNSS UTC | Decimal digit conversion; seconds vs minutes | Actual converted fixture time in source units |
| GNSS position | Fixture degree/minute components and integer units | Calculated unsigned millidegrees vs thousandths of a minute |
| Modem attention | UART command delimiter, bounded response, limited substring | Actual local command log and flag |
| Modem retry | One-based result and exclusive bound | Actual query log and simulated registration |
| Modem timeout | No response vs explicit failure, bounded retry | Actual command count and result |
| Practice authorization | Toy local record acceptance/rejection and reply | Command log, accepted practice list, ACK flag |
| Practice interruption | Local pending variable vs Boolean return | Actual empty accepted list, retained value and registration state |
| Station sensor | ADC count, threshold and UART category | Actual raw code and TX byte |
| Station storage | Integer quantization and independent SPI read | Actual ADC, transfer count and readback |
| Station location | Prepared sentence status gate, constant record 42 and limited reply predicate | Actual commands and accepted list or no operation |

The fresh verified-cache offline journey on desktop and phone navigates all 14 lessons with the exact original snippets before prediction, checks every named field, exercises an alternate ADC0 input and restores the challenge default, applies the displayed exact edit using the focused editor and keyboard selection (asserts the complete resulting source, rather than replacing the virtualized editor DOM), compiles and assesses genuine execution and builds a separate candidate UF2. Actual observation values and screenshots are captured, accessibility checked and external requests prohibited. The existing 77-pair/624-layout matrices and previous learner journeys remain in CI. The local GNSS parser is intentionally limited to supplied fixtures and does not verify geographic position, receiver accuracy, UTC clock, malformed-input robustness or full coordinate semantics. The practice modem uses no live service, credential, radio or network; acceptance is not real authentication, encryption, delivery or a durable queue. Station location sends a constant practice record rather than coordinates. Physical candidate replay and actual electrical transport remain separate and unverified; #24 is final.


**#64 follow-up:** This file describes the exact historical #56 review. The stable station-location screen now has a [complete sampled/stored/acknowledged application and updated learner guide](integrated-station.md); its old constant-record source and evidence above are not current behavior.
