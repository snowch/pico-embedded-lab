# Pico 2 (non-W), RISC-V, Pico SDK 2.3.1 startup.
# This physical-target program is not for the virtual entry harness.
.text
.globl main
.type main, @function
main:
    call stdio_init_all
    li a0, 25
    call gpio_init          # SDK configures GPIO mux and pad
    li t0, 0xd0000000
    li t1, 1 << 25
    sw t1, 0x38(t0)        # GPIO_OE_SET
again:
    li t0, 0xd0000000
    li t1, 1 << 25
    sw t1, 0x28(t0)        # GPIO_OUT_XOR
    la a0, message
    li a1, -1
    li a2, 1
    li a3, 1
    call stdio_put_string  # USB serial; SDK provides actual transport
    li a0, 500
    call sleep_ms
    j again
.size main, . - main
.section .rodata
message:
    .asciz "Pico 2: GPIO25 toggled"
