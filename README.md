# Sycamore Wallet Backend

A robust, idempotent wallet transfer system built with **NestJS**, **PostgreSQL**, and **Redis**.

This service implements secure fund transfers between wallets, featuring:

- **Idempotency**: Redis-based key tracking to prevent duplicate processing.
- **Concurrency Control**: Row-level database locking to handle race conditions.
- **Data Integrity**: Double-entry ledger system for auditability.
- **Precision**: `decimal.js` for accurate financial calculations.

## Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose

### Running with Docker (Recommended)

The easiest way to run the database and Redis services is via Docker:

```bash
# Start PostgreSQL and Redis containers
docker compose up -d

# Install dependencies
npm install

# Run database migrations
npm run migration:run

# Start the application
npm run start:dev
```

The server will start at `http://localhost:3000`.

### Local Development

If you prefer running services locally:

1. Ensure PostgreSQL (port 5433) and Redis (port 6379) are running.
2. Update `.env` with your credentials if different from defaults.
3. Run `npm run migration:run`.
4. Run `npm run start:dev`.

## API Usage

### Create Wallet

**POST** `/wallet`

```bash
curl -X POST http://localhost:3000/wallet \
  -H "Content-Type: application/json" \
  -d '{"userId": "user_123", "initialBalance": "1000.00"}'
```

### Transfer Funds

**POST** `/wallet/transfer`
Requires `x-idempotency-key` header for safety.

```bash
curl -X POST http://localhost:3000/wallet/transfer \
  -H "Content-Type: application/json" \
  -H "x-idempotency-key: unique-req-id-001" \
  -d '{
    "sourceWalletId": "UUID_FROM_ABOVE",
    "destinationWalletId": "UUID_FROM_ABOVE",
    "amount": "50.00",
    "description": "Payment for services"
  }'
```

### Check Balance

**GET** `/wallet/:id/balance`

## Testing

Comprehensive unit tests cover mathematical accuracy and concurrency.

```bash
# Run unit tests
npm run test
```

# Run tests with coverage report
npm run test:cov
```

## API Overview

### Wallet Operations

- `POST /wallet`: Create a new user wallet.
- `GET /wallet/:id/balance`: Fetch current balance.
- `POST /wallet/transfer`: Transfer funds (requires `x-idempotency-key` header).
- `GET /wallet/:id/transactions`: View transaction history.

### Interest Accrual

Automated via Cron job at midnight daily. Can also be triggered manually via `InterestService`.

## Architecture Notes

- **Idempotency**: Incoming requests are checked against Redis keys. A `pending` lock is set immediately to block concurrent identical requests.
- **Transactions**: All balance updates and ledger entries occur within a serializable database transaction using `LOCK.UPDATE` on wallet rows.
- **Double-Entry**: Every transfer creates one `debit` and one `credit` ledger entry, ensuring the sum of all changes is always zero.
- **Decimal Math**: Floating point math is strictly avoided in favor of arbitrary-precision decimal arithmetic.

## License

UNLICENSED
