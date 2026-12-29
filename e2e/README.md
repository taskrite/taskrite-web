# End-to-end tests

These Playwright tests open the main screens in Chromium after a real sign-in. You provide a test system and a test account.

## Requirements

- **Linux.** Playwright starts only inside the network sandbox in `test-infrastructure/isolation`. On Windows and macOS the tests stop with an error.
- **A test system** inside that sandbox: the web client, an API and an inbox that catches its e-mails. Never use a production system or a real account.

This repository contains neither the test API nor the inbox, and CI does not run these tests.

## Settings

| Variable                         | Purpose                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `E2E_BASE_URL`                   | Address of the web client. There is no default                                  |
| `E2E_EMAIL`, `E2E_PASSWORD`      | Test account                                                                    |
| `E2E_OTP_INBOX_URL`              | Address of the inbox, for example `http://127.0.0.1:8025`. The port is required |
| `E2E_CUSTOMER_PORTAL_ACCESS_KEY` | Optional. Access key for the customer portal test                               |
| `E2E_SKIP_WEB_SERVER`            | Optional. `1` when the web client is already running                            |

## Login codes

Signing in needs the code that the API sends by e-mail. The tests ask your inbox for it with `POST /login-otp` and the JSON body `{ "email", "challenge" }`. The inbox answers:

- `202` or `404` while the e-mail has not arrived
- otherwise JSON with `email`, `challenge`, `code` and `expiresAt`: the six-digit code and a UTC time in the future

An answer for another user or challenge, or an expired one, fails the test. Fixed codes are not supported. Do not log these requests, because they contain login codes.

## Running

```bash
npx playwright install chromium
npm run e2e:smoke
```
