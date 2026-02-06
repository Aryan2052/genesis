/**
 * Contract Configuration
 * All Ethereum Mainnet contract addresses and ABIs
 */

export const CONTRACTS = {
  // ==================== DeFi Lending Protocols ====================
  DEFI: {
    AAVE_V3_POOL: {
      address: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
      name: 'Aave V3 Pool',
      category: 'DeFi Lending',
      events: ['Supply', 'Withdraw', 'Borrow', 'Repay', 'LiquidationCall']
    },
    COMPOUND_V3_USDC: {
      address: '0xc3d688B66703497DAA19211EEdff47f25384cdc3',
      name: 'Compound V3 USDC',
      category: 'DeFi Lending',
      events: ['Supply', 'Withdraw', 'SupplyCollateral', 'WithdrawCollateral']
    }
  },

  // ==================== ERC-20 Tokens (Whale Tracking) ====================
  TOKENS: {
    USDC: {
      address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      name: 'USD Coin',
      symbol: 'USDC',
      decimals: 6,
      category: 'Stablecoin'
    },
    WETH: {
      address: '0xC02aaA39b223FE8D0A5e076E5b38b26161d5f0Ad',
      name: 'Wrapped Ether',
      symbol: 'WETH',
      decimals: 18,
      category: 'Native Token'
    },
    DAI: {
      address: '0x6B175474E89094C44Da98b954EeEaD3fB36eB88D',
      name: 'Dai Stablecoin',
      symbol: 'DAI',
      decimals: 18,
      category: 'Stablecoin'
    },
    USDT: {
      address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      name: 'Tether USD',
      symbol: 'USDT',
      decimals: 6,
      category: 'Stablecoin'
    }
  },

  // ==================== DAO Governance ====================
  DAO: {
    UNISWAP_GOVERNOR: {
      address: '0x408ED6354d4973f66138C91495F2f2FCbd8724C3',
      name: 'Uniswap Governor',
      category: 'DAO Governance',
      events: ['ProposalCreated', 'VoteCast', 'ProposalExecuted', 'ProposalCanceled']
    },
    COMPOUND_GOVERNOR: {
      address: '0xc0Da02939E1441F497fd74F78cE7Decb17B66529',
      name: 'Compound Governor Bravo',
      category: 'DAO Governance',
      events: ['ProposalCreated', 'VoteCast', 'ProposalQueued', 'ProposalExecuted']
    }
  }
};

// ==================== Contract ABIs ====================
// Minimal ABIs containing only the events we monitor

export const ABIS = {
  // Standard ERC-20 Token Events
  ERC20: [
    'event Transfer(address indexed from, address indexed to, uint256 value)',
    'event Approval(address indexed owner, address indexed spender, uint256 value)'
  ],

  // Aave V3 Pool Events
  AAVE_V3: [
    'event Supply(address indexed reserve, address user, address indexed onBehalfOf, uint256 amount, uint16 indexed referralCode)',
    'event Withdraw(address indexed reserve, address indexed user, address indexed to, uint256 amount)',
    'event Borrow(address indexed reserve, address user, address indexed onBehalfOf, uint256 amount, uint8 interestRateMode, uint256 borrowRate, uint16 indexed referralCode)',
    'event Repay(address indexed reserve, address indexed user, address indexed repayer, uint256 amount, bool useATokens)',
    'event LiquidationCall(address indexed collateralAsset, address indexed debtAsset, address indexed user, uint256 debtToCover, uint256 liquidatedCollateralAmount, address liquidator, bool receiveAToken)'
  ],

  // Compound V3 Events
  COMPOUND_V3: [
    'event Supply(address indexed from, address indexed dst, uint256 amount)',
    'event Withdraw(address indexed src, address indexed to, uint256 amount)',
    'event SupplyCollateral(address indexed from, address indexed dst, address indexed asset, uint256 amount)',
    'event WithdrawCollateral(address indexed src, address indexed to, address indexed asset, uint256 amount)'
  ],

  // Governor/DAO Events
  GOVERNOR: [
    'event ProposalCreated(uint256 indexed proposalId, address proposer, address[] targets, uint256[] values, string[] signatures, bytes[] calldatas, uint256 startBlock, uint256 endBlock, string description)',
    'event VoteCast(address indexed voter, uint256 indexed proposalId, uint8 support, uint256 weight, string reason)',
    'event ProposalQueued(uint256 indexed proposalId, uint256 eta)',
    'event ProposalExecuted(uint256 indexed proposalId)',
    'event ProposalCanceled(uint256 indexed proposalId)'
  ]
};

// ==================== Detection Thresholds ====================
// Values in USD for signal detection

export const THRESHOLDS = {
  // Token Transfer Thresholds
  WHALE_TRANSFER: 1_000_000,      // $1M - Whale alert
  LARGE_TRANSFER: 100_000,        // $100K - Large transfer
  MEDIUM_TRANSFER: 10_000,        // $10K - Medium transfer
  
  // DeFi Activity Thresholds
  LARGE_BORROW: 500_000,          // $500K
  LARGE_SUPPLY: 500_000,          // $500K
  LIQUIDATION_ALERT: 50_000,      // $50K
  
  // DAO Governance Thresholds
  GOVERNANCE_VOTES: 1_000_000,    // 1M voting power
  WHALE_VOTE: 500_000             // 500K voting power
};

// ==================== Finality Settings ====================
// Blockchain confirmation settings

export const FINALITY = {
  CONFIRMATIONS: 12,              // Standard Ethereum finality
  REORG_SAFE_BLOCKS: 64,          // Deep reorg protection
  BLOCK_TIME: 12,                 // Average block time in seconds
  CHECK_INTERVAL: 15000           // Check finality every 15 seconds
};

// ==================== Network Configuration ====================
export const NETWORK = {
  CHAIN_ID: 1,
  NAME: 'Ethereum Mainnet',
  EXPLORER: 'https://etherscan.io',
  CURRENCY: 'ETH'
};

// ==================== Approximate Price Data ====================
// For USD calculation (should be replaced with real price oracle)
export const APPROXIMATE_PRICES = {
  ETH: 3500,
  BTC: 65000,
  // Stablecoins are assumed 1:1
};

// Helper function to get token info
export function getTokenInfo(address: string) {
  for (const [key, value] of Object.entries(CONTRACTS.TOKENS)) {
    if (value.address.toLowerCase() === address.toLowerCase()) {
      return { ...value, key };
    }
  }
  return null;
}

// Helper function to get contract info
export function getContractInfo(address: string) {
  // Check DeFi contracts
  for (const [key, value] of Object.entries(CONTRACTS.DEFI)) {
    if (value.address.toLowerCase() === address.toLowerCase()) {
      return { ...value, key, type: 'DEFI' };
    }
  }
  
  // Check DAO contracts
  for (const [key, value] of Object.entries(CONTRACTS.DAO)) {
    if (value.address.toLowerCase() === address.toLowerCase()) {
      return { ...value, key, type: 'DAO' };
    }
  }
  
  // Check token contracts
  for (const [key, value] of Object.entries(CONTRACTS.TOKENS)) {
    if (value.address.toLowerCase() === address.toLowerCase()) {
      return { ...value, key, type: 'TOKEN' };
    }
  }
  
  return null;
}

export default {
  CONTRACTS,
  ABIS,
  THRESHOLDS,
  FINALITY,
  NETWORK,
  APPROXIMATE_PRICES,
  getTokenInfo,
  getContractInfo
};
