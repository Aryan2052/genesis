/**
 * Database Service
 * Handles all PostgreSQL database operations
 */

import { Pool, PoolClient } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

export class DatabaseService {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.POSTGRES_HOST || 'localhost',
      port: parseInt(process.env.POSTGRES_PORT || '5432'),
      database: process.env.POSTGRES_DB || 'blockchain_indexer',
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD,
      max: 20, // Maximum pool size
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    this.pool.on('error', (err) => {
      console.error('Unexpected database error:', err);
    });
  }

  /**
   * Test database connection
   */
  async testConnection(): Promise<void> {
    try {
      const client = await this.pool.connect();
      const result = await client.query('SELECT NOW()');
      console.log('✅ Database connected successfully');
      console.log(`   Server time: ${result.rows[0].now}`);
      client.release();
    } catch (error) {
      console.error('❌ Database connection failed:', error);
      throw error;
    }
  }

  /**
   * Store a raw blockchain event
   */
  async storeRawEvent(event: any): Promise<void> {
    const query = `
      INSERT INTO blockchain_events (
        event_type,
        contract_address,
        block_number,
        transaction_hash,
        event_data,
        is_finalized,
        confidence_level,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      ON CONFLICT (transaction_hash, event_type) 
      DO UPDATE SET 
        event_data = EXCLUDED.event_data,
        updated_at = NOW()
    `;

    const contractAddress = 
      event.tokenAddress || 
      event.reserve || 
      event.collateralAsset ||
      event.dao || 
      'UNKNOWN';

    const values = [
      event.type,
      contractAddress,
      event.blockNumber,
      event.transactionHash,
      JSON.stringify(event),
      false, // Not finalized yet
      'PENDING'
    ];

    try {
      await this.pool.query(query, values);
    } catch (error) {
      console.error('❌ Error storing event:', error);
      throw error;
    }
  }

  /**
   * Mark an event as finalized
   */
  async markEventFinalized(transactionHash: string): Promise<void> {
    const query = `
      UPDATE blockchain_events 
      SET 
        is_finalized = true, 
        confidence_level = 'HIGH',
        finalized_at = NOW(),
        updated_at = NOW()
      WHERE transaction_hash = $1
    `;

    try {
      const result = await this.pool.query(query, [transactionHash]);
      if (result.rowCount === 0) {
        console.warn(`⚠️  No event found with tx hash: ${transactionHash}`);
      }
    } catch (error) {
      console.error('❌ Error marking event as finalized:', error);
      throw error;
    }
  }

  /**
   * Get events by type
   */
  async getEventsByType(eventType: string, limit: number = 100): Promise<any[]> {
    const query = `
      SELECT 
        id,
        event_type,
        contract_address,
        block_number,
        transaction_hash,
        event_data,
        is_finalized,
        confidence_level,
        created_at,
        finalized_at
      FROM blockchain_events 
      WHERE event_type = $1 
      ORDER BY created_at DESC 
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [eventType, limit]);
      return result.rows;
    } catch (error) {
      console.error('❌ Error fetching events by type:', error);
      return [];
    }
  }

  /**
   * Get events by contract address
   */
  async getEventsByContract(contractAddress: string, limit: number = 100): Promise<any[]> {
    const query = `
      SELECT 
        id,
        event_type,
        contract_address,
        block_number,
        transaction_hash,
        event_data,
        is_finalized,
        confidence_level,
        created_at,
        finalized_at
      FROM blockchain_events 
      WHERE contract_address = $1 
      ORDER BY created_at DESC 
      LIMIT $2
    `;

    try {
      const result = await this.pool.query(query, [contractAddress, limit]);
      return result.rows;
    } catch (error) {
      console.error('❌ Error fetching events by contract:', error);
      return [];
    }
  }

  /**
   * Get unfinalized events
   */
  async getUnfinalizedEvents(): Promise<any[]> {
    const query = `
      SELECT 
        id,
        event_type,
        contract_address,
        block_number,
        transaction_hash,
        event_data,
        confidence_level,
        created_at
      FROM blockchain_events 
      WHERE is_finalized = false 
      ORDER BY block_number ASC
    `;

    try {
      const result = await this.pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('❌ Error fetching unfinalized events:', error);
      return [];
    }
  }

  /**
   * Get event statistics
   */
  async getEventStats(timeRangeHours: number = 24): Promise<any[]> {
    const query = `
      SELECT 
        event_type,
        COUNT(*) as total_count,
        COUNT(CASE WHEN is_finalized = true THEN 1 END) as finalized_count,
        COUNT(CASE WHEN is_finalized = false THEN 1 END) as pending_count,
        MIN(block_number) as earliest_block,
        MAX(block_number) as latest_block,
        MIN(created_at) as first_seen,
        MAX(created_at) as last_seen
      FROM blockchain_events 
      WHERE created_at > NOW() - INTERVAL '${timeRangeHours} hours'
      GROUP BY event_type
      ORDER BY total_count DESC
    `;

    try {
      const result = await this.pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('❌ Error fetching event stats:', error);
      return [];
    }
  }

  /**
   * Get recent events (all types)
   */
  async getRecentEvents(limit: number = 50): Promise<any[]> {
    const query = `
      SELECT 
        id,
        event_type,
        contract_address,
        block_number,
        transaction_hash,
        event_data,
        is_finalized,
        confidence_level,
        created_at,
        finalized_at
      FROM blockchain_events 
      ORDER BY created_at DESC 
      LIMIT $1
    `;

    try {
      const result = await this.pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('❌ Error fetching recent events:', error);
      return [];
    }
  }

  /**
   * Store notification record
   */
  async storeNotification(
    eventId: number,
    notificationType: string,
    recipient: string,
    status: string
  ): Promise<void> {
    const query = `
      INSERT INTO notifications (
        event_id,
        notification_type,
        recipient,
        status,
        created_at
      ) VALUES ($1, $2, $3, $4, NOW())
    `;

    try {
      await this.pool.query(query, [eventId, notificationType, recipient, status]);
    } catch (error) {
      console.error('❌ Error storing notification:', error);
    }
  }

  /**
   * Update notification status
   */
  async updateNotificationStatus(
    notificationId: number,
    status: string,
    errorMessage?: string
  ): Promise<void> {
    const query = `
      UPDATE notifications 
      SET 
        status = $1,
        error_message = $2,
        sent_at = CASE WHEN $1 = 'SENT' THEN NOW() ELSE sent_at END
      WHERE id = $3
    `;

    try {
      await this.pool.query(query, [status, errorMessage || null, notificationId]);
    } catch (error) {
      console.error('❌ Error updating notification status:', error);
    }
  }

  /**
   * Create custom user alert rule
   */
  async createUserAlert(
    userId: string,
    alertName: string,
    contractAddress: string,
    eventTypes: string[],
    conditions: any,
    notificationChannels: string[]
  ): Promise<void> {
    const query = `
      INSERT INTO user_alerts (
        user_id,
        alert_name,
        contract_address,
        event_types,
        conditions,
        notification_channels,
        is_active,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, true, NOW(), NOW())
    `;

    const values = [
      userId,
      alertName,
      contractAddress,
      eventTypes,
      JSON.stringify(conditions),
      notificationChannels
    ];

    try {
      await this.pool.query(query, values);
    } catch (error) {
      console.error('❌ Error creating user alert:', error);
      throw error;
    }
  }

  /**
   * Get user alert rules
   */
  async getUserAlerts(userId: string): Promise<any[]> {
    const query = `
      SELECT * FROM user_alerts 
      WHERE user_id = $1 AND is_active = true
      ORDER BY created_at DESC
    `;

    try {
      const result = await this.pool.query(query, [userId]);
      return result.rows;
    } catch (error) {
      console.error('❌ Error fetching user alerts:', error);
      return [];
    }
  }

  /**
   * Delete old events (cleanup)
   */
  async deleteOldEvents(daysToKeep: number = 30): Promise<number> {
    const query = `
      DELETE FROM blockchain_events 
      WHERE created_at < NOW() - INTERVAL '${daysToKeep} days'
    `;

    try {
      const result = await this.pool.query(query);
      return result.rowCount || 0;
    } catch (error) {
      console.error('❌ Error deleting old events:', error);
      return 0;
    }
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<any> {
    const query = `
      SELECT 
        (SELECT COUNT(*) FROM blockchain_events) as total_events,
        (SELECT COUNT(*) FROM blockchain_events WHERE is_finalized = true) as finalized_events,
        (SELECT COUNT(*) FROM blockchain_events WHERE is_finalized = false) as pending_events,
        (SELECT COUNT(*) FROM notifications) as total_notifications,
        (SELECT pg_size_pretty(pg_database_size(current_database()))) as database_size
    `;

    try {
      const result = await this.pool.query(query);
      return result.rows[0];
    } catch (error) {
      console.error('❌ Error fetching database stats:', error);
      return {};
    }
  }

  /**
   * Execute custom query
   */
  async query(sql: string, params?: any[]): Promise<any> {
    try {
      const result = await this.pool.query(sql, params);
      return result.rows;
    } catch (error) {
      console.error('❌ Error executing query:', error);
      throw error;
    }
  }

  /**
   * Close database connection pool
   */
  async close(): Promise<void> {
    try {
      await this.pool.end();
      console.log('✅ Database connections closed');
    } catch (error) {
      console.error('❌ Error closing database:', error);
    }
  }
}
