# Login OTP inbox fixture

`otp-inbox.cjs` defines the test-only protocol the E2E tests use to read a login code
from a synthetic mail sink on literal loopback. It performs no I/O itself and is not a
production API or an authentication bypass.

`node test-infrastructure/isolation/runner.cjs launch-readiness-policy` runs its offline
protocol tests. See `e2e/README.md` for the endpoint the inbox must implement.
