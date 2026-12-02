export const demo = `# Virtual Pico 2: turn the onboard LED on.
# The model starts with GPIO pads/mux already configured for SIO.
.text
.globl main
main:
    li t0, 0xd0000000     # SIO register base
    li t1, 1 << 25       # GPIO 25 bit mask
    sw t1, 0x38(t0)      # GPIO_OE_SET: enable output
    sw t1, 0x18(t0)      # GPIO_OUT_SET: set output high
hold:
    j hold               # keep the firmware running
`;
