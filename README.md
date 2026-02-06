# Genesis - Blockchain Event Monitor

Real-time Ethereum blockchain event monitoring and intelligent notification system.

## Features

- 🔍 Real-time event monitoring from major DeFi protocols (Aave, Compound, Uniswap)
- 🐋 Whale transaction detection
- 🏛️ DAO governance event tracking
- 📊 Event classification and prioritization
- ✅ Block confirmation tracking (finality)
- 🔔 Multi-channel notifications (Slack, Telegram, Cyrene AI)
- 💾 PostgreSQL event storage
- 🔄 Auto-reconnection with exponential backoff

## Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- Ethereum node access (Alchemy, Infura, or your own node)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and add your credentials:
- Ethereum node WebSocket URL (Alchemy/Infura)
- PostgreSQL connection details
- Notification service webhooks

### 3. Set Up Database

```bash
# Create the database
createdb genesis_events

# Run migrations
npm run migrate
```

### 4. Run the Application

**Development mode (with auto-reload):**
```bash
npm run watch
```

**Production mode:**
```bash
npm run build
npm start
```

## Project Structure

```
genesis/
├── src/
│   ├── index.ts                    # Main entry point
│   ├── config/
│   │   └── contracts.ts            # Smart contract configs
│   ├── listeners/
│   │   └── blockchainListener.ts   # WebSocket event listener
│   ├── processors/
│   │   └── eventProcessor.ts       # Event classification
│   ├── database/
│   │   ├── database.ts             # Database operations
│   │   └── migrate.ts              # Schema setup
│   └── notifications/
│       └── notificationService.ts  # Alert delivery
```

## Configuration

### Contract Monitoring

Edit `src/config/contracts.ts` to add/remove contracts to monitor.

### Alert Rules

Configure thresholds in `.env`:
- `WHALE_THRESHOLD` - Minimum USD value for whale alerts
- `LARGE_TRANSACTION_THRESHOLD` - Large transaction threshold

## Database Schema

- `events` - All blockchain events
- `alert_rules` - User-defined notification rules
- `event_confirmations` - Block confirmation tracking
- `statistics` - Aggregated metrics

## Notification Channels

### Slack
Set `SLACK_WEBHOOK_URL` in `.env`

### Telegram
Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in `.env`

### Cyrene AI
Set `CYRENE_WEBHOOK_URL` in `.env`

## Monitoring

The system displays real-time stats:
- Total events processed
- Events by type (Transfer, Swap, Governance)
- Whale transactions detected
- Current block number

## Troubleshooting

**WebSocket disconnects frequently:**
- Check your Ethereum node limits
- Verify network stability
- Auto-reconnection should handle transient issues

**Database connection errors:**
- Verify PostgreSQL is running
- Check connection string in `.env`
- Ensure database exists

**Missing events:**
- Events require 12 confirmations before being marked as finalized
- Check `CONFIRMATION_BLOCKS` setting

## Development

```bash
# Run with auto-reload
npm run watch

# Build TypeScript
npm run build

# Lint code
npm run lint
```

## License

MIT
