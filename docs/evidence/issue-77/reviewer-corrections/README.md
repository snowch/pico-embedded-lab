# Independent reviewer corrections

Reproduced the requested ADC input and invalid fetched WebAssembly conditions in
Chromium against real worker entrypoints. ADC input is changed using the actual
range control with the compiler module request held, while preserving the local
"Rebuild to resample" text. The busy badge persists until cancellation.

Actual HTTP 200 response with invalid WASM bytes is supplied for each of the
course (TinyCC), assembly (GNU assembler), ARM (assembler), and firmware
(objdump) entrypoints. Each reports unavailable; removing the response fault
allows a real fresh build and the green availability tick. See the paired
header screenshots. Normal invalid learner source still reports green with
its local build diagnostic in the existing real lifecycle test.

Targeted Chromium tests: 3/3 pass.
Tool-source Node tests: 4/4 pass (factory provenance included).
Exact-head hosted full CI required again; no approval or deployment claim.
