.syntax unified
.cpu cortex-m33
.thumb
.text
.global main
.thumb_func
main:
    bl stdio_init_all
    movs r0,#25
    bl gpio_init
1:  movs r0,#100
    bl sleep_ms
    b 1b
