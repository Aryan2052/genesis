/**
 * Main Entry Point for Blockchain Event Indexer
 * Team Goose - Cyrene AI Platform
 */

import { BlockchainListener } from './listeners/blockchainListener';
import { DatabaseService } from './database/database';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

class Application {
  private listener: BlockchainListener | null = null;
  private database: DatabaseService | null = null;
  private startTime: number = 0;

  async start() {
    this.startTime = Date.now();
    
    this.printBanner();
    this.checkEnvironment();

    try {
      // Initialize database
      console.log('🗄️  Initializing database...');
      this.database = new DatabaseService();
      await this.database.testConnection();

      // Initialize blockchain listener
      console.log('\n📡 Initializing blockchain listeners...');
      this.listener = new BlockchainListener();

      // Start all listeners
      await this.listener.startAllListeners();

      this.printStatus();
      this.startPeriodicStats();

    } catch (error) {
      console.error('\n❌ Failed to start application:', error);
      process.exit(1);
    }
  }

  private printBanner() {
    console.log('');
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║                                                        ║');
    console.log('║  Blockchain Event Indexer & Notification System       ║');
    console.log('║                                                        ║');
    console.log('║  Team: Goose                                           ║');
    console.log('║  Platform: Cyrene AI                                   ║');
    console.log('║  Version: 1.0.0                                        ║');
    console.log('║                                                        ║');
    console.log('╚════════════════════════════════════════════════════════╝');
    console.log('');
  }

  private checkEnvironment() {
    console.log('🔍 Checking environment configuration...\n');

    const required = [
      'QUICKNODE_URL',
      'INFURA_URL',
      'POSTGRES_HOST',
      'POSTGRES_DB',
      'POSTGRES_USER',
      'POSTGRES_PASSWORD'
    ];

    const optional = [
      'SLACK_WEBHOOK_URL',
      'TELEGRAM_BOT_TOKEN',
      'CYRENE_API_KEY',
      'CYRENE_ENDPOINT'
    ];

    let missingRequired = false;

    // Check required
    required.forEach(key => {
      if (process.env[key]) {
        console.log(`   ✓ ${key}`);
      } else {
        console.log(`   ✗ ${key} (REQUIRED)`);
        missingRequired = true;
      }
    });

    // Check optional
    console.log('\n   Optional configurations:');
    optional.forEach(key => {
      if (process.env[key]) {
        console.log(`   ✓ ${key}`);
      } else {
        console.log(`   ○ ${key} (optional)`);
      }
    });

    if (missingRequired) {
      console.error('\n❌ Missing required environment variables!');
      console.error('Please check your .env file and try again.\n');
      process.exit(1);
    }

    console.log('');
  }

  private printStatus() {
    console.log('');
    console.log('════════════════════════════════════════════════════════');
    console.log('✅ System Running Successfully!');
    console.log('════════════════════════════════════════════════════════');
    console.log('');
    console.log('🌐 Network: Ethereum Mainnet');
    console.log('');
    console.log('📊 Monitoring:');
    console.log('');
    console.log('  🏦 DeFi Protocols:');
    console.log('     • Aave V3 - Supply, Borrow, Liquidations, Repay');
    console.log('     • Compound V3 - Supply, Withdraw, Collateral');
    console.log('');
    console.log('  💰 Token Transfers:');
    console.log('     • USDC - Whale threshold: $1M+');
    console.log('     • WETH - Whale threshold: $1M+');
    console.log('     • DAI - Whale threshold: $1M+');
    console.log('     • USDT - Whale threshold: $1M+');
    console.log('');
    console.log('  🏛️  DAO Governance:');
    console.log('     • Uniswap - Proposals & Voting');
    console.log('     • Compound - Proposals & Voting');
    console.log('');
    console.log('🔔 Alert Channels:');
    if (process.env.SLACK_WEBHOOK_URL) {
      console.log('     ✓ Slack');
    }
    if (process.env.TELEGRAM_BOT_TOKEN) {
      console.log('     ✓ Telegram');
    }
    if (process.env.CYRENE_ENDPOINT) {
      console.log('     ✓ Cyrene AI Webhook');
    }
    console.log('');
    console.log('⚙️  Features:');
    console.log('     • Finality-aware (12 confirmations)');
    console.log('     • Reorg-safe architecture');
    console.log('     • Signal-first detection');
    console.log('     • Real-time event processing');
    console.log('');
    console.log('════════════════════════════════════════════════════════');
    console.log('');
    console.log('📝 Logs will appear below as events are detected...');
    console.log('🛑 Press Ctrl+C to stop gracefully');
    console.log('');
  }

  private startPeriodicStats() {
    // Show stats every 10 minutes
    setInterval(async () => {
      try {
        if (!this.database) return;

        const stats = await this.database.getEventStats(1); // Last hour
        const dbStats = await this.database.getDatabaseStats();
        const uptime = Math.floor((Date.now() - this.startTime) / 1000);

        console.log('\n════════════════════════════════════════════════════════');
        console.log('📊 System Statistics');
        console.log('════════════════════════════════════════════════════════');
        console.log(`Uptime: ${this.formatUptime(uptime)}`);
        console.log(`Database Size: ${dbStats.database_size || 'Unknown'}`);
        console.log(`Total Events: ${dbStats.total_events || 0}`);
        console.log(`Finalized: ${dbStats.finalized_events || 0}`);
        console.log(`Pending: ${dbStats.pending_events || 0}`);
        console.log('');
        
        if (stats && stats.length > 0) {
          console.log('Last Hour Activity:');
          stats.forEach((stat: any) => {
            console.log(`  ${stat.event_type}: ${stat.total_count} events (${stat.finalized_count} finalized)`);
          });
        } else {
          console.log('No events in the last hour');
        }
        
        console.log('════════════════════════════════════════════════════════\n');
      } catch (error) {
        console.error('Error fetching stats:', error);
      }
    }, 600000); // 10 minutes
  }

  private formatUptime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours}h ${minutes}m ${secs}s`;
  }

  async stop() {
    console.log('');
    console.log('════════════════════════════════════════════════════════');
    console.log('🛑 Shutting Down Gracefully...');
    console.log('════════════════════════════════════════════════════════');

    try {
      if (this.listener) {
        console.log('\n📡 Stopping blockchain listeners...');
        await this.listener.stop();
      }

      if (this.database) {
        console.log('🗄️  Closing database connections...');
        await this.database.close();
      }

      const uptime = Math.floor((Date.now() - this.startTime) / 1000);
      console.log(`\n✅ Shutdown complete (Uptime: ${this.formatUptime(uptime)})`);
      console.log('');
      
      process.exit(0);
    } catch (error) {
      console.error('\n❌ Error during shutdown:', error);
      process.exit(1);
    }
  }
}

// Create application instance
const app = new Application();

// Start the application
app.start().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

// Graceful shutdown handlers
process.on('SIGINT', async () => {
  console.log('\n'); // New line after ^C
  await app.stop();
});

process.on('SIGTERM', async () => {
  await app.stop();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise);
  console.error('Reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});
