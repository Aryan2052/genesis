/**
 * Event Processor
 * Classifies blockchain events, checks finality, and triggers alerts
 */

import { ethers } from 'ethers';
import { THRESHOLDS, FINALITY, APPROXIMATE_PRICES, getTokenInfo } from '../config/contracts';
import { DatabaseService } from '../database/database';
import { NotificationService } from '../notifications/notificationService';

interface BlockchainEvent {
  type: string;
  blockNumber: number;
  transactionHash: string;
  timestamp: number;
  [key: string]: any;
}

interface EventClassification {
  isNoise: boolean;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  reason: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export class EventProcessor {
  private db: DatabaseService;
  private notifier: NotificationService;
  private pendingEvents: Map<string, BlockchainEvent> = new Map();
  private provider: ethers.JsonRpcProvider;

  constructor() {
    this.db = new DatabaseService();
    this.notifier = new NotificationService();
    this.provider = new ethers.JsonRpcProvider(process.env.INFURA_URL);
  }

  /**
   * Main event processing pipeline
   */
  async processEvent(event: BlockchainEvent) {
    const shortTx = event.transactionHash.substring(0, 10);
    console.log(`\n📥 Event received: ${event.type}`);
    console.log(`   Block: ${event.blockNumber} | Tx: ${shortTx}...`);

    try {
      // Step 1: Store raw event in database
      await this.db.storeRawEvent(event);

      // Step 2: Classify event (signal vs noise)
      const classification = this.classifyEvent(event);

      if (classification.isNoise) {
        console.log(`   ⊘ Filtered as noise: ${classification.reason}`);
        return;
      }

      console.log(`   ✓ Signal detected | Confidence: ${classification.confidence} | Priority: ${classification.priority}`);
      console.log(`   Reason: ${classification.reason}`);

      // Step 3: Add to pending events for finality check
      const eventKey = `${event.transactionHash}-${event.type}`;
      this.pendingEvents.set(eventKey, event);

      // Step 4: Wait for finality (async, non-blocking)
      this.waitForFinalityAndNotify(event, classification);

    } catch (error) {
      console.error(`   ❌ Error processing event:`, error);
    }
  }

  /**
   * Classify event to determine if it's a signal or noise
   */
  private classifyEvent(event: BlockchainEvent): EventClassification {
    // ==================== Token Transfer Classification ====================
    if (event.type === 'TOKEN_TRANSFER') {
      return this.classifyTokenTransfer(event);
    }

    // ==================== DeFi Event Classification ====================
    if (event.type === 'DEFI_LIQUIDATION') {
      return {
        isNoise: false,
        confidence: 'HIGH',
        reason: 'Liquidation event - always critical',
        priority: 'CRITICAL'
      };
    }

    if (event.type === 'DEFI_BORROW') {
      return this.classifyDeFiBorrow(event);
    }

    if (event.type === 'DEFI_SUPPLY') {
      return this.classifyDeFiSupply(event);
    }

    if (event.type === 'DEFI_WITHDRAW') {
      return this.classifyDeFiWithdraw(event);
    }

    // ==================== DAO Governance Classification ====================
    if (event.type === 'DAO_PROPOSAL_CREATED') {
      return {
        isNoise: false,
        confidence: 'HIGH',
        reason: 'New governance proposal created',
        priority: 'HIGH'
      };
    }

    if (event.type === 'DAO_PROPOSAL_EXECUTED') {
      return {
        isNoise: false,
        confidence: 'HIGH',
        reason: 'Governance proposal executed',
        priority: 'HIGH'
      };
    }

    if (event.type === 'DAO_VOTE_CAST') {
      return this.classifyDAOVote(event);
    }

    // ==================== Default Classification ====================
    return {
      isNoise: false,
      confidence: 'MEDIUM',
      reason: 'Unclassified event type',
      priority: 'MEDIUM'
    };
  }

  /**
   * Classify token transfer events
   */
  private classifyTokenTransfer(event: BlockchainEvent): EventClassification {
    try {
      // Parse amount based on decimals
      const amountInUnits = parseFloat(
        ethers.formatUnits(event.amount, event.decimals)
      );

      // Calculate approximate USD value
      let usdValue = amountInUnits;

      // For WETH, multiply by ETH price
      if (event.token === 'WETH') {
        usdValue = amountInUnits * APPROXIMATE_PRICES.ETH;
      }
      // For DAI (already in USD, 1:1)
      // For USDC/USDT (stablecoins, 1:1)

      // Whale threshold check
      if (usdValue >= THRESHOLDS.WHALE_TRANSFER) {
        return {
          isNoise: false,
          confidence: 'HIGH',
          reason: `🐋 Whale transfer: ${this.formatUSD(usdValue)} ${event.token}`,
          priority: 'CRITICAL'
        };
      }

      // Large transfer
      if (usdValue >= THRESHOLDS.LARGE_TRANSFER) {
        return {
          isNoise: false,
          confidence: 'HIGH',
          reason: `Large transfer: ${this.formatUSD(usdValue)} ${event.token}`,
          priority: 'HIGH'
        };
      }

      // Medium transfer
      if (usdValue >= THRESHOLDS.MEDIUM_TRANSFER) {
        return {
          isNoise: false,
          confidence: 'MEDIUM',
          reason: `Medium transfer: ${this.formatUSD(usdValue)} ${event.token}`,
          priority: 'MEDIUM'
        };
      }

      // Filter small transfers
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: `Transfer below threshold: ${this.formatUSD(usdValue)}`,
        priority: 'LOW'
      };

    } catch (error) {
      console.error('Error classifying token transfer:', error);
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Error parsing transfer amount',
        priority: 'LOW'
      };
    }
  }

  /**
   * Classify DeFi borrow events
   */
  private classifyDeFiBorrow(event: BlockchainEvent): EventClassification {
    try {
      const borrowAmount = parseFloat(ethers.formatUnits(event.amount, 18));
      const usdValue = borrowAmount * APPROXIMATE_PRICES.ETH; // Approximate

      if (usdValue >= THRESHOLDS.LARGE_BORROW) {
        return {
          isNoise: false,
          confidence: 'HIGH',
          reason: `Large borrow: ${this.formatUSD(usdValue)} on ${event.protocol}`,
          priority: 'HIGH'
        };
      }

      // Filter small borrows
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Borrow below threshold',
        priority: 'LOW'
      };
    } catch (error) {
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Error parsing borrow amount',
        priority: 'LOW'
      };
    }
  }

  /**
   * Classify DeFi supply events
   */
  private classifyDeFiSupply(event: BlockchainEvent): EventClassification {
    try {
      const supplyAmount = parseFloat(ethers.formatUnits(event.amount, 18));
      const usdValue = supplyAmount * APPROXIMATE_PRICES.ETH; // Approximate

      if (usdValue >= THRESHOLDS.LARGE_SUPPLY) {
        return {
          isNoise: false,
          confidence: 'MEDIUM',
          reason: `Large supply: ${this.formatUSD(usdValue)} on ${event.protocol}`,
          priority: 'MEDIUM'
        };
      }

      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Supply below threshold',
        priority: 'LOW'
      };
    } catch (error) {
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Error parsing supply amount',
        priority: 'LOW'
      };
    }
  }

  /**
   * Classify DeFi withdraw events
   */
  private classifyDeFiWithdraw(event: BlockchainEvent): EventClassification {
    try {
      const withdrawAmount = parseFloat(ethers.formatUnits(event.amount, 18));
      const usdValue = withdrawAmount * APPROXIMATE_PRICES.ETH; // Approximate

      if (usdValue >= THRESHOLDS.LARGE_SUPPLY) {
        return {
          isNoise: false,
          confidence: 'MEDIUM',
          reason: `Large withdrawal: ${this.formatUSD(usdValue)} from ${event.protocol}`,
          priority: 'MEDIUM'
        };
      }

      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Withdrawal below threshold',
        priority: 'LOW'
      };
    } catch (error) {
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Error parsing withdrawal amount',
        priority: 'LOW'
      };
    }
  }

  /**
   * Classify DAO vote events
   */
  private classifyDAOVote(event: BlockchainEvent): EventClassification {
    try {
      const voteWeight = parseFloat(ethers.formatUnits(event.weight, 18));

      if (voteWeight >= THRESHOLDS.GOVERNANCE_VOTES) {
        return {
          isNoise: false,
          confidence: 'HIGH',
          reason: `🐋 Whale vote: ${voteWeight.toLocaleString()} votes on ${event.dao}`,
          priority: 'HIGH'
        };
      }

      if (voteWeight >= THRESHOLDS.WHALE_VOTE) {
        return {
          isNoise: false,
          confidence: 'MEDIUM',
          reason: `Significant vote: ${voteWeight.toLocaleString()} votes on ${event.dao}`,
          priority: 'MEDIUM'
        };
      }

      // Filter small votes
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Vote below significance threshold',
        priority: 'LOW'
      };
    } catch (error) {
      return {
        isNoise: true,
        confidence: 'LOW',
        reason: 'Error parsing vote weight',
        priority: 'LOW'
      };
    }
  }

  /**
   * Wait for event finality and then notify
   */
  private async waitForFinalityAndNotify(
    event: BlockchainEvent,
    classification: EventClassification
  ) {
    const eventKey = `${event.transactionHash}-${event.type}`;
    let checkCount = 0;
    const maxChecks = 60; // Maximum ~15 minutes

    const finalityInterval = setInterval(async () => {
      try {
        checkCount++;

        // Check if event has reached finality
        const isFinalized = await this.checkFinality(event.blockNumber);

        if (isFinalized) {
          clearInterval(finalityInterval);

          console.log(`   ✓ Event finalized after ${FINALITY.CONFIRMATIONS} confirmations`);

          // Update database
          await this.db.markEventFinalized(event.transactionHash);

          // Send notifications
          await this.notifier.sendAlert(event, classification);

          // Remove from pending
          this.pendingEvents.delete(eventKey);
        } else if (checkCount >= maxChecks) {
          clearInterval(finalityInterval);
          console.warn(`   ⚠️  Finality check timeout for ${event.transactionHash}`);
          this.pendingEvents.delete(eventKey);
        }
      } catch (error) {
        console.error(`   ❌ Error checking finality:`, error);
      }
    }, FINALITY.CHECK_INTERVAL);
  }

  /**
   * Check if an event has reached finality
   */
  private async checkFinality(blockNumber: number): Promise<boolean> {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      const confirmations = currentBlock - blockNumber;
      return confirmations >= FINALITY.CONFIRMATIONS;
    } catch (error) {
      console.error('Error checking finality:', error);
      return false;
    }
  }

  /**
   * Aggregate similar events (for deduplication)
   */
  aggregateEvents(events: BlockchainEvent[]): BlockchainEvent[] {
    const aggregated = new Map<string, BlockchainEvent>();

    for (const event of events) {
      // Create unique key based on event type and participants
      const key = `${event.type}-${event.user || event.from}-${event.blockNumber}`;

      if (!aggregated.has(key)) {
        aggregated.set(key, event);
      } else {
        // Could merge event data here if needed
      }
    }

    return Array.from(aggregated.values());
  }

  /**
   * Get pending events count
   */
  getPendingEventsCount(): number {
    return this.pendingEvents.size;
  }

  /**
   * Format USD value
   */
  private formatUSD(value: number): string {
    return `$${value.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })}`;
  }

  /**
   * Get statistics about processed events
   */
  async getStats(hours: number = 24) {
    return await this.db.getEventStats(hours);
  }
}
