import { rateLimitSeconds, retryAfterSeconds } from '../rateLimitMessage';

const response = (status: number, retryAfter: string | null = null) =>
  ({ status, headers: { get: () => retryAfter } }) as unknown as Response;

test.each([rateLimitSeconds, retryAfterSeconds])('the Retry-After header wins over the message', readSeconds => {
  expect(readSeconds(response(429, '45'), 'Too many requests. Retry after 90 seconds.')).toBe(45);
  expect(readSeconds(response(429, new Date(Date.now() - 5000).toUTCString()), undefined)).toBe(0);
  expect(readSeconds(response(400, '45'), undefined)).toBe(0);
  expect(readSeconds(response(429), undefined)).toBe(0);
});

test('without a header the wait is read from the message', () => {
  const limited = response(429);
  expect(rateLimitSeconds(limited, 'Try again in 30 seconds')).toBe(30);
  expect(rateLimitSeconds(limited, 'Lütfen 120 saniye bekleyin.')).toBe(120);
  expect(retryAfterSeconds(limited, 'Too many attempts. Retry after 90 seconds.')).toBe(90);
  expect(retryAfterSeconds(limited, 'Lütfen 120 saniye bekleyin.')).toBe(120);
  expect(retryAfterSeconds(limited, 'Try again in 30 seconds')).toBe(0);
});
