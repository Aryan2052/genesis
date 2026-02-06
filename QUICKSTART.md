# Quick Start Guide

## Step-by-Step Setup

### 1. Prerequisites Check
```bash
node -v    # Should be 18.x or higher
psql --version  # Should be 14.x or higher
```

### 2. Install Everything
```bash
# Make setup script executable
chmod +x setup.sh

# Run automated setup
./setup.sh
```

OR manually:

```bash
# Install Node dependencies
npm install

# Copy environment file
cp .env.example .env
```

### 3. Get Your API Keys

**Ethereum Node (Required):**
- Go to https://www.alchemy.com or https://www.infura.io
- Create free account
- Create new project
- Copy WebSocket URL (wss://...)

**Slack Webhook (Optional):**
- Go to https://api.slack.com/messaging/webhooks
- Create incoming webhook
- Copy webhook URL

**Telegram Bot (Optional):**
- Message @BotFather on Telegram
- Create new bot with `/newbot`
- Copy bot token
- Get your chat ID from @userinfobot

### 4. Configure .env File

Edit `.env` file:

```env
# REQUIRED - Get from Alchemy/Infura
ETHEREUM_WS_URL=wss://eth-mainnet.g.alchemy.com/v2/YOUR_KEY_HERE

# REQUIRED - Your PostgreSQL database
DATABASE_URL=postgresql://username:password@localhost:5432/genesis_events

# OPTIONAL - Notifications
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
TELEGRAM_BOT_TOKEN=123456:ABC-DEF...
```

### 5. Set Up Database

```bash
# Create the database
createdb genesis_events

# Run migrations (creates tables)
npm run migrate
```

You should see:
```
✅ Database migration completed successfully!
```

### 6. Start the Application

**Option A: Development Mode (recommended for testing)**
```bash
npm run dev
```

**Option B: Watch Mode (auto-restarts on changes)**
```bash
npm run watch
```

**Option C: Production Mode**
```bash
npm run build
npm start
```

### 7. Verify It's Working

You should see output like:

```
🎯 Genesis Blockchain Monitor Starting...
==========================================
🔌 Connecting to Ethereum WebSocket...
✅ Connected to Ethereum network
📊 Listening to 8 contracts
🗄️ Database connected

📈 Statistics:
   Total Events: 0
   Transfers: 0
   Swaps: 0
   Governance: 0
   Whale Alerts: 0
   Current Block: 18521943
```

When events come in:
```
📥 New Event: Transfer on USDC
   Amount: $50,000
   Priority: MEDIUM
   Confirmations: 1/12
```

## Troubleshooting

### "Connection refused" error
- Check if PostgreSQL is running: `pg_isready`
- Start PostgreSQL: `sudo service postgresql start` (Linux) or `brew services start postgresql` (Mac)

### "WebSocket connection failed"
- Verify your `ETHEREUM_WS_URL` in `.env`
- Check if you have API credits remaining on Alchemy/Infura
- Try the HTTP URL instead temporarily

### "Table does not exist"
- Run migrations: `npm run migrate`

### No events showing up
- Events need 12 block confirmations (about 2-3 minutes)
- Check if contracts in `src/config/contracts.ts` are active
- Look for errors in console

## Testing Without Waiting

Want to see it work immediately? Lower confirmations in `.env`:

```env
CONFIRMATION_BLOCKS=1
```

This marks events as finalized after just 1 block (15 seconds).

## Next Steps

1. ✅ Get it running with `npm run dev`
2. 📊 Watch events flow in
3. 🔔 Configure your preferred notification channels
4. 🎯 Adjust thresholds in `.env` to filter what matters to you
5. 📈 Check the database to see stored events: `psql genesis_events -c "SELECT * FROM events LIMIT 5;"`

## Common Commands

```bash
# Development
npm run dev          # Run once
npm run watch        # Auto-reload on changes

# Production
npm run build        # Compile TypeScript
npm start           # Run compiled code

# Database
npm run migrate     # Create/update tables
psql genesis_events # Open database CLI

# Maintenance
npm run clean       # Remove built files
npm install         # Reinstall dependencies
```

## Getting Help

- Check logs for error messages
- Verify all API keys are correct in `.env`
- Make sure database is running and accessible
- Check firewall isn't blocking WebSocket connections

---

**You're all set! 🎉 The monitor should now be tracking blockchain events in real-time.**
