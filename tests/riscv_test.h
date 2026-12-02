// Adapt the upstream rv32ui self-checking vectors to the model-entry harness.
// Only the environment/pass-fail signalling is replaced; no privilege setup.
#ifndef MODEL_RISCV_TEST_H
#define MODEL_RISCV_TEST_H
#define RVTEST_RV32U
#define RVTEST_RV64U
#define TESTNUM gp
#define RVTEST_CODE_BEGIN .text; .globl main; main:
#define RVTEST_CODE_END
#define RVTEST_DATA_BEGIN .align 4
#define RVTEST_DATA_END
#define RVTEST_PASS li x31, 1; 1: j 1b
#define RVTEST_FAIL li x31, 2; 1: j 1b
#endif
