/**
 * Blockchain Event Listener
 * Connects to Ethereum and listens to smart contract events
 */

import { ethers } from 'ethers';
import { CONTRACTS, ABIS, FINALITY } from '../config/contracts';
import { EventProcessor } from '../processors/eventProcessor';
import dotenv from 'dotenv';

dotenv.config();

export class BlockchainListener {
  private provider: ethers.WebSocketProvider;
  private fallbackProvider: ethers.JsonRpcProvider;
  private eventProcessor: EventProcessor;
  private contracts: Map<string, ethers.Contract> = new Map();
  private isRunning: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;

  constructor() {
    // Primary WebSocket provider (QuickNode)
    const quicknodeUrl = process.env.QUICKNODE_URL;
    if (!quicknodeUrl) {
      throw new Error('QUICKNODE_URL not found in environment variables');
    }

    this.provider = new ethers.WebSocketProvider(quicknodeUrl);

    // Fallback HTTP provider (Infura)
    const infuraUrl = process.env.INFURA_URL;
    if (!infuraUrl) {
      throw new Error('INFURA_URL not found in environment variables');
    }

    this.fallbackProvider = new ethers.JsonRpcProvider(infuraUrl);

    // Initialize event processor
    this.eventProcessor = new EventProcessor();
    
    // Setup error handling
    this.setupErrorHandling();
  }

  /**
   * Setup error handlers and reconnection logic
   */
  private setupErrorHandling() {
    this.provider.on('error', (error) => {
      console.error('❌ WebSocket provider error:', error.message);
      if (this.isRunning) {
        this.reconnect();
      }
    });

    this.provider.on('close', () => {
      console.warn('⚠️  WebSocket connection closed');
      if (this.isRunning) {
        this.reconnect();
      }
    });

    // Monitor connection health
    this.startHealthCheck();
  }

  /**
   * Periodic health check
   */
  private startHealthCheck() {
    setInterval(async () => {
      try {
        await this.provider.getBlockNumber();
      } catch (error) {
        console.error('❌ Health check failed:', error);
        if (this.isRunning) {
          this.reconnect();
        }
      }
    }, 60000); // Check every minute
  }

  /**
   * Reconnect to the blockchain provider
   */
  private async reconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('❌ Max reconnection attempts reached. Please restart the application.');
      return;
    }

    this.reconnectAttempts++;
    console.log(`🔄 Attempting to reconnect... (Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    try {
      // Destroy old provider
      await this.provider.destroy();

      // Create new provider
      this.provider = new ethers.WebSocketProvider(process.env.QUICKNODE_URL || '');
      this.setupErrorHandling();

      // Restart all listeners
      await this.startAllListeners();

      console.log('✅ Reconnection successful');
      this.reconnectAttempts = 0; // Reset counter on success
    } catch (error) {
      console.error('❌ Reconnection failed:', error);
      // Wait before retrying
      setTimeout(() => this.reconnect(), 5000 * this.reconnectAttempts);
    }
  }

  /**
   * Listen to ERC-20 token transfers (whale movements)
   */
  async listenToTokenTransfers() {
    console.log('\n📊 Starting token transfer listeners...');

    for (const [tokenName, tokenConfig] of Object.entries(CONTRACTS.TOKENS)) {
      const contract = new ethers.Contract(
        tokenConfig.address,
        ABIS.ERC20,
        this.provider
      );

      this.contracts.set(`TOKEN_${tokenName}`, contract);

      // Listen to Transfer events
      contract.on('Transfer', async (from, to, amount, event) => {
        try {
          const eventData = {
            type: 'TOKEN_TRANSFER',
            token: tokenName,
            tokenAddress: tokenConfig.address,
            tokenSymbol: tokenConfig.symbol,
            from,
            to,
            amount: amount.toString(),
            decimals: tokenConfig.decimals,
            blockNumber: event.log.blockNumber,
            transactionHash: event.log.transactionHash,
            logIndex: event.log.index,
            timestamp: Date.now()
          };

          await this.eventProcessor.processEvent(eventData);
        } catch (error) {
          console.error(`Error processing ${tokenName} transfer:`, error);
        }
      });

      console.log(`   ✓ ${tokenName} (${tokenConfig.address})`);
    }

    console.log(`✅ Monitoring ${Object.keys(CONTRACTS.TOKENS).length} tokens for whale movements`);
  }

  /**
   * Listen to DeFi protocol events
   */
  async listenToDeFiEvents() {
    console.log('\n🏦 Starting DeFi protocol listeners...');

    // ==================== Aave V3 ====================
    const aaveContract = new ethers.Contract(
      CONTRACTS.DEFI.AAVE_V3_POOL.address,
      ABIS.AAVE_V3,
      this.provider
    );

    this.contracts.set('AAVE_V3', aaveContract);

    // Supply event
    aaveContract.on('Supply', async (reserve, user, onBehalfOf, amount, referralCode, event) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DEFI_SUPPLY',
          protocol: 'Aave V3',
          reserve,
          user,
          onBehalfOf,
          amount: amount.toString(),
          referralCode,
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Aave Supply:', error);
      }
    });

    // Withdraw event
    aaveContract.on('Withdraw', async (reserve, user, to, amount, event) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DEFI_WITHDRAW',
          protocol: 'Aave V3',
          reserve,
          user,
          to,
          amount: amount.toString(),
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Aave Withdraw:', error);
      }
    });

    // Borrow event
    aaveContract.on('Borrow', async (
      reserve,
      user,
      onBehalfOf,
      amount,
      interestRateMode,
      borrowRate,
      referralCode,
      event
    ) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DEFI_BORROW',
          protocol: 'Aave V3',
          reserve,
          user,
          onBehalfOf,
          amount: amount.toString(),
          interestRateMode,
          borrowRate: borrowRate.toString(),
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Aave Borrow:', error);
      }
    });

    // Repay event
    aaveContract.on('Repay', async (reserve, user, repayer, amount, useATokens, event) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DEFI_REPAY',
          protocol: 'Aave V3',
          reserve,
          user,
          repayer,
          amount: amount.toString(),
          useATokens,
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Aave Repay:', error);
      }
    });

    // Liquidation event (HIGH PRIORITY)
    aaveContract.on('LiquidationCall', async (
      collateralAsset,
      debtAsset,
      user,
      debtToCover,
      liquidatedCollateralAmount,
      liquidator,
      receiveAToken,
      event
    ) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DEFI_LIQUIDATION',
          protocol: 'Aave V3',
          collateralAsset,
          debtAsset,
          user,
          debtToCover: debtToCover.toString(),
          liquidatedCollateralAmount: liquidatedCollateralAmount.toString(),
          liquidator,
          receiveAToken,
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now(),
          severity: 'HIGH'
        });
      } catch (error) {
        console.error('Error processing Aave Liquidation:', error);
      }
    });

    console.log(`   ✓ Aave V3 Pool (${CONTRACTS.DEFI.AAVE_V3_POOL.address})`);

    // ==================== Compound V3 ====================
    const compoundContract = new ethers.Contract(
      CONTRACTS.DEFI.COMPOUND_V3_USDC.address,
      ABIS.COMPOUND_V3,
      this.provider
    );

    this.contracts.set('COMPOUND_V3', compoundContract);

    // Compound Supply
    compoundContract.on('Supply', async (from, dst, amount, event) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DEFI_SUPPLY',
          protocol: 'Compound V3',
          from,
          to: dst,
          amount: amount.toString(),
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Compound Supply:', error);
      }
    });

    console.log(`   ✓ Compound V3 USDC (${CONTRACTS.DEFI.COMPOUND_V3_USDC.address})`);
    console.log(`✅ Monitoring 2 DeFi protocols`);
  }

  /**
   * Listen to DAO governance events
   */
  async listenToDAOEvents() {
    console.log('\n🏛️  Starting DAO governance listeners...');

    // ==================== Uniswap Governor ====================
    const uniswapGov = new ethers.Contract(
      CONTRACTS.DAO.UNISWAP_GOVERNOR.address,
      ABIS.GOVERNOR,
      this.provider
    );

    this.contracts.set('UNISWAP_GOV', uniswapGov);

    // Proposal Created
    uniswapGov.on('ProposalCreated', async (
      proposalId,
      proposer,
      targets,
      values,
      signatures,
      calldatas,
      startBlock,
      endBlock,
      description,
      event
    ) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DAO_PROPOSAL_CREATED',
          dao: 'Uniswap',
          proposalId: proposalId.toString(),
          proposer,
          targets,
          values: values.map((v: any) => v.toString()),
          signatures,
          description,
          startBlock: startBlock.toString(),
          endBlock: endBlock.toString(),
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Uniswap Proposal:', error);
      }
    });

    // Vote Cast
    uniswapGov.on('VoteCast', async (voter, proposalId, support, weight, reason, event) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DAO_VOTE_CAST',
          dao: 'Uniswap',
          proposalId: proposalId.toString(),
          voter,
          support,
          weight: weight.toString(),
          reason,
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Uniswap Vote:', error);
      }
    });

    // Proposal Executed
    uniswapGov.on('ProposalExecuted', async (proposalId, event) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DAO_PROPOSAL_EXECUTED',
          dao: 'Uniswap',
          proposalId: proposalId.toString(),
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Uniswap Execution:', error);
      }
    });

    console.log(`   ✓ Uniswap Governor (${CONTRACTS.DAO.UNISWAP_GOVERNOR.address})`);

    // ==================== Compound Governor ====================
    const compoundGov = new ethers.Contract(
      CONTRACTS.DAO.COMPOUND_GOVERNOR.address,
      ABIS.GOVERNOR,
      this.provider
    );

    this.contracts.set('COMPOUND_GOV', compoundGov);

    // Similar events for Compound
    compoundGov.on('ProposalCreated', async (
      proposalId,
      proposer,
      targets,
      values,
      signatures,
      calldatas,
      startBlock,
      endBlock,
      description,
      event
    ) => {
      try {
        await this.eventProcessor.processEvent({
          type: 'DAO_PROPOSAL_CREATED',
          dao: 'Compound',
          proposalId: proposalId.toString(),
          proposer,
          description,
          startBlock: startBlock.toString(),
          endBlock: endBlock.toString(),
          blockNumber: event.log.blockNumber,
          transactionHash: event.log.transactionHash,
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Error processing Compound Proposal:', error);
      }
    });

    console.log(`   ✓ Compound Governor (${CONTRACTS.DAO.COMPOUND_GOVERNOR.address})`);
    console.log(`✅ Monitoring 2 DAO governance systems`);
  }

  /**
   * Start all listeners
   */
  async startAllListeners() {
    this.isRunning = true;

    try {
      // Test connection first
      const blockNumber = await this.provider.getBlockNumber();
      console.log(`📡 Connected to Ethereum Mainnet (Block: ${blockNumber})`);

      // Start all listeners
      await this.listenToTokenTransfers();
      await this.listenToDeFiEvents();
      await this.listenToDAOEvents();

      console.log('\n════════════════════════════════════════════════════════');
      console.log(`🚀 All listeners started successfully!`);
      console.log(`📊 Monitoring ${this.contracts.size} smart contracts`);
      console.log('════════════════════════════════════════════════════════\n');
    } catch (error) {
      console.error('❌ Error starting listeners:', error);
      throw error;
    }
  }

  /**
   * Check if an event has reached finality
   */
  async checkFinality(blockNumber: number): Promise<boolean> {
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
   * Get current block number
   */
  async getCurrentBlock(): Promise<number> {
    return await this.provider.getBlockNumber();
  }

  /**
   * Stop all listeners
   */
  async stop() {
    this.isRunning = false;
    console.log('⏸️  Stopping all listeners...');

    for (const [name, contract] of this.contracts) {
      try {
        contract.removeAllListeners();
        console.log(`   ✓ Stopped ${name}`);
      } catch (error) {
        console.error(`   ✗ Error stopping ${name}:`, error);
      }
    }

    try {
      await this.provider.destroy();
      console.log('   ✓ WebSocket connection closed');
    } catch (error) {
      console.error('   ✗ Error closing WebSocket:', error);
    }
  }
}
