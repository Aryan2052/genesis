/**
 * Notification Service
 * Sends alerts via Slack, Telegram, Email, and Webhooks
 */

import { IncomingWebhook } from '@slack/webhook';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

interface EventClassification {
  isNoise: boolean;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  reason: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export class NotificationService {
  private slackWebhook: IncomingWebhook | null = null;
  private telegramEnabled: boolean = false;
  private webhookEnabled: boolean = false;

  constructor() {
    // Initialize Slack webhook
    if (process.env.SLACK_WEBHOOK_URL) {
      this.slackWebhook = new IncomingWebhook(process.env.SLACK_WEBHOOK_URL);
      console.log('✅ Slack notifications enabled');
    }

    // Check Telegram configuration
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      this.telegramEnabled = true;
      console.log('✅ Telegram notifications enabled');
    }

    // Check webhook configuration
    if (process.env.CYRENE_ENDPOINT && process.env.CYRENE_API_KEY) {
      this.webhookEnabled = true;
      console.log('✅ Cyrene AI webhook enabled');
    }
  }

  /**
   * Send alert to all configured channels
   */
  async sendAlert(event: any, classification: EventClassification) {
    const shortTx = event.transactionHash.substring(0, 10);
    console.log(`\n📢 Sending notifications for: ${event.type} (${shortTx}...)`);

    const promises: Promise<void>[] = [];

    // Send to Slack
    if (this.slackWebhook) {
      promises.push(this.sendSlackAlert(event, classification));
    }

    // Send to Telegram
    if (this.telegramEnabled) {
      promises.push(this.sendTelegramAlert(event, classification));
    }

    // Send to webhook (Cyrene AI)
    if (this.webhookEnabled) {
      promises.push(this.sendWebhook(event, classification));
    }

    // Wait for all notifications
    const results = await Promise.allSettled(promises);

    // Log results
    let successCount = 0;
    let failCount = 0;

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        successCount++;
      } else {
        failCount++;
        console.error(`   ❌ Notification ${index + 1} failed:`, result.reason);
      }
    });

    console.log(`   ✓ Sent to ${successCount} channel(s)${failCount > 0 ? `, ${failCount} failed` : ''}`);
  }

  /**
   * Format message for notifications
   */
  private formatMessage(event: any, classification: EventClassification): string {
    const priority = this.getPriorityEmoji(classification.priority);
    let message = `${priority} **${event.type.replace(/_/g, ' ')}**\n\n`;

    switch (event.type) {
      case 'TOKEN_TRANSFER':
        message += this.formatTokenTransfer(event);
        break;
      case 'DEFI_LIQUIDATION':
        message += this.formatLiquidation(event);
        break;
      case 'DEFI_BORROW':
        message += this.formatBorrow(event);
        break;
      case 'DEFI_SUPPLY':
        message += this.formatSupply(event);
        break;
      case 'DEFI_WITHDRAW':
        message += this.formatWithdraw(event);
        break;
      case 'DAO_PROPOSAL_CREATED':
        message += this.formatProposal(event);
        break;
      case 'DAO_VOTE_CAST':
        message += this.formatVote(event);
        break;
      case 'DAO_PROPOSAL_EXECUTED':
        message += this.formatProposalExecuted(event);
        break;
      default:
        message += `Transaction: ${event.transactionHash}\n`;
    }

    message += `\n📊 **Details:**\n`;
    message += `• Block: ${event.blockNumber}\n`;
    message += `• Confidence: ${classification.confidence}\n`;
    message += `• Priority: ${classification.priority}\n`;
    message += `• Finalized: ✅\n`;
    message += `\n🔗 [View on Etherscan](https://etherscan.io/tx/${event.transactionHash})`;

    return message;
  }

  /**
   * Format token transfer event
   */
  private formatTokenTransfer(event: any): string {
    const amount = parseFloat(
      (BigInt(event.amount) / BigInt(10 ** event.decimals)).toString()
    ).toLocaleString();

    return `🐋 **Whale Transfer Detected**\n\n` +
           `• Token: ${event.token} (${event.tokenSymbol})\n` +
           `• Amount: ${amount} ${event.tokenSymbol}\n` +
           `• From: \`${this.shortenAddress(event.from)}\`\n` +
           `• To: \`${this.shortenAddress(event.to)}\``;
  }

  /**
   * Format liquidation event
   */
  private formatLiquidation(event: any): string {
    return `⚠️ **Liquidation Alert**\n\n` +
           `• Protocol: ${event.protocol}\n` +
           `• User: \`${this.shortenAddress(event.user)}\`\n` +
           `• Liquidator: \`${this.shortenAddress(event.liquidator)}\`\n` +
           `• Debt Asset: \`${this.shortenAddress(event.debtAsset)}\`\n` +
           `• Collateral Asset: \`${this.shortenAddress(event.collateralAsset)}\``;
  }

  /**
   * Format borrow event
   */
  private formatBorrow(event: any): string {
    return `💰 **Large Borrow**\n\n` +
           `• Protocol: ${event.protocol}\n` +
           `• User: \`${this.shortenAddress(event.user)}\`\n` +
           `• Reserve: \`${this.shortenAddress(event.reserve)}\``;
  }

  /**
   * Format supply event
   */
  private formatSupply(event: any): string {
    return `💵 **Large Supply**\n\n` +
           `• Protocol: ${event.protocol}\n` +
           `• User: \`${this.shortenAddress(event.user || event.from)}\``;
  }

  /**
   * Format withdraw event
   */
  private formatWithdraw(event: any): string {
    return `💸 **Large Withdrawal**\n\n` +
           `• Protocol: ${event.protocol}\n` +
           `• User: \`${this.shortenAddress(event.user)}\`\n` +
           `• To: \`${this.shortenAddress(event.to)}\``;
  }

  /**
   * Format proposal event
   */
  private formatProposal(event: any): string {
    const description = event.description.substring(0, 200);
    return `🏛️ **New Governance Proposal**\n\n` +
           `• DAO: ${event.dao}\n` +
           `• Proposal ID: ${event.proposalId}\n` +
           `• Proposer: \`${this.shortenAddress(event.proposer)}\`\n` +
           `• Description: ${description}${event.description.length > 200 ? '...' : ''}\n` +
           `• Voting Period: Block ${event.startBlock} - ${event.endBlock}`;
  }

  /**
   * Format vote event
   */
  private formatVote(event: any): string {
    const support = event.support === 1 ? '✅ For' : '❌ Against';
    return `🗳️ **Whale Vote Cast**\n\n` +
           `• DAO: ${event.dao}\n` +
           `• Proposal ID: ${event.proposalId}\n` +
           `• Voter: \`${this.shortenAddress(event.voter)}\`\n` +
           `• Vote: ${support}\n` +
           `• Weight: ${event.weight}`;
  }

  /**
   * Format proposal executed event
   */
  private formatProposalExecuted(event: any): string {
    return `✅ **Proposal Executed**\n\n` +
           `• DAO: ${event.dao}\n` +
           `• Proposal ID: ${event.proposalId}`;
  }

  /**
   * Send Slack alert
   */
  private async sendSlackAlert(event: any, classification: EventClassification): Promise<void> {
    if (!this.slackWebhook) return;

    try {
      const message = this.formatMessage(event, classification);
      const color = this.getPriorityColor(classification.priority);

      await this.slackWebhook.send({
        text: `${event.type} - ${classification.reason}`,
        attachments: [
          {
            color: color,
            text: message,
            footer: 'Blockchain Event Indexer | Team Goose',
            ts: Math.floor(Date.now() / 1000).toString()
          }
        ]
      });

      console.log('   ✓ Slack alert sent');
    } catch (error: any) {
      console.error('   ✗ Slack alert failed:', error.message);
      throw error;
    }
  }

  /**
   * Send Telegram alert
   */
  private async sendTelegramAlert(event: any, classification: EventClassification): Promise<void> {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!botToken || !chatId) return;

    try {
      const message = this.formatMessage(event, classification);

      await axios.post(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          chat_id: chatId,
          text: message,
          parse_mode: 'Markdown',
          disable_web_page_preview: false
        }
      );

      console.log('   ✓ Telegram alert sent');
    } catch (error: any) {
      console.error('   ✗ Telegram alert failed:', error.message);
      throw error;
    }
  }

  /**
   * Send webhook to Cyrene AI
   */
  private async sendWebhook(event: any, classification: EventClassification): Promise<void> {
    const webhookUrl = process.env.CYRENE_ENDPOINT;
    const apiKey = process.env.CYRENE_API_KEY;

    if (!webhookUrl || !apiKey) return;

    try {
      const payload = {
        event: event,
        classification: classification,
        timestamp: new Date().toISOString(),
        source: 'blockchain-event-indexer',
        team: 'Goose'
      };

      await axios.post(`${webhookUrl}/events`, payload, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      console.log('   ✓ Webhook sent to Cyrene AI');
    } catch (error: any) {
      console.error('   ✗ Webhook failed:', error.message);
      throw error;
    }
  }

  /**
   * Send email notification (optional)
   */
  async sendEmailAlert(
    to: string,
    subject: string,
    body: string
  ): Promise<void> {
    // TODO: Implement email sending using nodemailer
    console.log(`📧 Email would be sent to ${to}: ${subject}`);
  }

  /**
   * Helper: Shorten Ethereum address
   */
  private shortenAddress(address: string): string {
    if (!address) return 'Unknown';
    return `${address.substring(0, 6)}...${address.substring(38)}`;
  }

  /**
   * Helper: Get priority emoji
   */
  private getPriorityEmoji(priority: string): string {
    switch (priority) {
      case 'CRITICAL': return '🚨';
      case 'HIGH': return '⚠️';
      case 'MEDIUM': return '📊';
      case 'LOW': return 'ℹ️';
      default: return '📌';
    }
  }

  /**
   * Helper: Get priority color for Slack
   */
  private getPriorityColor(priority: string): string {
    switch (priority) {
      case 'CRITICAL': return '#ff0000'; // Red
      case 'HIGH': return '#ff9900';     // Orange
      case 'MEDIUM': return '#ffcc00';   // Yellow
      case 'LOW': return '#36a64f';      // Green
      default: return '#808080';         // Gray
    }
  }

  /**
   * Test notification configuration
   */
  async testNotifications(): Promise<void> {
    console.log('\n🧪 Testing notification channels...\n');

    const testEvent = {
      type: 'TEST_EVENT',
      transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      blockNumber: 19000000,
      timestamp: Date.now()
    };

    const testClassification: EventClassification = {
      isNoise: false,
      confidence: 'HIGH',
      reason: 'Test notification from Blockchain Event Indexer',
      priority: 'MEDIUM'
    };

    await this.sendAlert(testEvent, testClassification);
  }
}
