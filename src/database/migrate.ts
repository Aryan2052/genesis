/**
 * Database Migration Script
 * Creates all necessary tables and indexes
 */

import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432'),
  database: process.env.POSTGRES_DB || 'blockchain_indexer',
  user: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD,
});

async function migrate() {
  console.log('════════════════════════════════════════════════════════');
  console.log('Starting Database Migration');
  console.log('════════════════════════════════════════════════════════\n');

  try {
    // Test connection
    const client = await pool.connect();
    console.log('✅ Connected to PostgreSQL');
    client.release();

    // ==================== Create blockchain_events table ====================
    console.log('\n📊 Creating blockchain_events table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS blockchain_events (
        id SERIAL PRIMARY KEY,
        event_type VARCHAR(100) NOT NULL,
        contract_address VARCHAR(42),
        block_number INTEGER NOT NULL,
        transaction_hash VARCHAR(66) NOT NULL,
        event_data JSONB NOT NULL,
        is_finalized BOOLEAN DEFAULT FALSE,
        confidence_level VARCHAR(20) DEFAULT 'PENDING',
        created_at TIMESTAMP DEFAULT NOW(),
        finalized_at TIMESTAMP,
        updated_at TIMESTAMP DEFAULT NOW(),
        CONSTRAINT unique_event UNIQUE(transaction_hash, event_type)
      );
    `);
    console.log('   ✓ blockchain_events table created');

    // ==================== Create indexes for blockchain_events ====================
    console.log('\n🔍 Creating indexes for blockchain_events...');
    
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_block_number 
      ON blockchain_events(block_number);
    `);
    console.log('   ✓ Index on block_number');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_contract_address 
      ON blockchain_events(contract_address);
    `);
    console.log('   ✓ Index on contract_address');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_event_type 
      ON blockchain_events(event_type);
    `);
    console.log('   ✓ Index on event_type');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_created_at 
      ON blockchain_events(created_at DESC);
    `);
    console.log('   ✓ Index on created_at');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_is_finalized 
      ON blockchain_events(is_finalized);
    `);
    console.log('   ✓ Index on is_finalized');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_tx_hash 
      ON blockchain_events(transaction_hash);
    `);
    console.log('   ✓ Index on transaction_hash');

    // Composite index for common queries
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_blockchain_events_type_finalized 
      ON blockchain_events(event_type, is_finalized);
    `);
    console.log('   ✓ Composite index on event_type + is_finalized');

    // ==================== Create notifications table ====================
    console.log('\n📧 Creating notifications table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        event_id INTEGER REFERENCES blockchain_events(id) ON DELETE CASCADE,
        notification_type VARCHAR(50) NOT NULL,
        recipient VARCHAR(255),
        status VARCHAR(20) DEFAULT 'PENDING',
        sent_at TIMESTAMP,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('   ✓ notifications table created');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_event_id 
      ON notifications(event_id);
    `);
    console.log('   ✓ Index on event_id');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_status 
      ON notifications(status);
    `);
    console.log('   ✓ Index on status');

    // ==================== Create user_alerts table ====================
    console.log('\n⚙️  Creating user_alerts table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_alerts (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        alert_name VARCHAR(255) NOT NULL,
        contract_address VARCHAR(42),
        event_types TEXT[],
        conditions JSONB,
        notification_channels TEXT[],
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('   ✓ user_alerts table created');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_user_alerts_user_id 
      ON user_alerts(user_id);
    `);
    console.log('   ✓ Index on user_id');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_user_alerts_is_active 
      ON user_alerts(is_active);
    `);
    console.log('   ✓ Index on is_active');

    // ==================== Create system_stats table ====================
    console.log('\n📈 Creating system_stats table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS system_stats (
        id SERIAL PRIMARY KEY,
        metric_name VARCHAR(100) NOT NULL,
        metric_value NUMERIC,
        metadata JSONB,
        recorded_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('   ✓ system_stats table created');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_system_stats_metric_name 
      ON system_stats(metric_name);
    `);
    console.log('   ✓ Index on metric_name');

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_system_stats_recorded_at 
      ON system_stats(recorded_at DESC);
    `);
    console.log('   ✓ Index on recorded_at');

    // ==================== Create views for common queries ====================
    console.log('\n👁️  Creating database views...');
    
    await pool.query(`
      CREATE OR REPLACE VIEW recent_events_view AS
      SELECT 
        id,
        event_type,
        contract_address,
        block_number,
        transaction_hash,
        is_finalized,
        confidence_level,
        created_at,
        finalized_at
      FROM blockchain_events
      ORDER BY created_at DESC
      LIMIT 100;
    `);
    console.log('   ✓ View: recent_events_view');

    await pool.query(`
      CREATE OR REPLACE VIEW event_summary_view AS
      SELECT 
        event_type,
        COUNT(*) as total_count,
        COUNT(CASE WHEN is_finalized = true THEN 1 END) as finalized_count,
        COUNT(CASE WHEN is_finalized = false THEN 1 END) as pending_count,
        MAX(created_at) as last_event_at
      FROM blockchain_events
      GROUP BY event_type;
    `);
    console.log('   ✓ View: event_summary_view');

    // ==================== Verify migration ====================
    console.log('\n✅ Verifying migration...');
    
    const tables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);

    console.log('\n📋 Created tables:');
    tables.rows.forEach(row => {
      console.log(`   • ${row.table_name}`);
    });

    const indexes = await pool.query(`
      SELECT indexname 
      FROM pg_indexes 
      WHERE schemaname = 'public' 
      ORDER BY indexname;
    `);

    console.log(`\n🔍 Created ${indexes.rows.length} indexes`);

    console.log('\n════════════════════════════════════════════════════════');
    console.log('✅ Migration Completed Successfully!');
    console.log('════════════════════════════════════════════════════════\n');

    console.log('Next steps:');
    console.log('1. Configure your .env file with API keys');
    console.log('2. Run: npm run dev');
    console.log('3. Monitor the console for blockchain events\n');

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run migration
if (require.main === module) {
  migrate();
}

export default migrate;
