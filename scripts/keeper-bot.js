#!/usr/bin/env node

/**
 * Keeper Bot for DeFi Yield Aggregator
 * Monitors opportunities and executes strategies
 * 
 * Run with: node scripts/keeper-bot.js
 */

const { ethers } = require('ethers');
const axios = require('axios');
require('dotenv').config();

class KeeperBot {
  constructor() {
    this.providers = {
      ethereum: new ethers.JsonRpcProvider(process.env.ETH_RPC),
      bsc: new ethers.JsonRpcProvider(process.env.BSC_RPC),
      polygon: new ethers.JsonRpcProvider(process.env.POLYGON_RPC),
      arbitrum: new ethers.JsonRpcProvider(process.env.ARB_RPC)
    };
    
    this.wallet = new ethers.Wallet(process.env.KEEPER_PRIVATE_KEY);
    this.isRunning = false;
    this.profits = [];
  }

  async start() {
    console.log('🤖 Keeper Bot Starting...');
    console.log(`Address: ${this.wallet.address}`);
    this.isRunning = true;
    
    // Main loop
    while (this.isRunning) {
      try {
        await this.checkArbitrageOpportunities();
        await this.harvestYields();
        await this.rebalanceStrategies();
        await this.checkLiquidations();
        
        // Wait before next iteration
        await this.sleep(10000); // 10 seconds
      } catch (error) {
        console.error('Bot error:', error);
        await this.sleep(30000); // Wait 30s on error
      }
    }
  }

  async checkArbitrageOpportunities() {
    console.log('🔍 Checking arbitrage opportunities...');
    
    // TODO: add more tokens, this is basic af
    const tokens = ['USDC', 'USDT', 'DAI', 'WETH'];
    const dexes = ['uniswap', 'sushiswap', 'curve']; // should add balancer
    
    for (const token of tokens) {
      const prices = await this.getPricesAcrossDexes(token, dexes);
      const opportunity = this.findArbitrage(prices);
      
      if (opportunity && opportunity.profit > 50) { // Min $50 profit
        console.log(`💰 Arbitrage found! Token: ${token}, Profit: $${opportunity.profit}`);
        await this.executeArbitrage(opportunity);
      }
    }
  }

  async getPricesAcrossDexes(token, dexes) {
    // In production, would query actual DEX contracts
    // Mock data for demo
    const prices = {};
    for (const dex of dexes) {
      prices[dex] = Math.random() * 0.02 + 0.99; // $0.99 - $1.01
    }
    return prices;
  }

  findArbitrage(prices) {
    const dexes = Object.keys(prices);
    let maxProfit = 0;
    let bestPath = null;
    
    for (let i = 0; i < dexes.length; i++) {
      for (let j = i + 1; j < dexes.length; j++) {
        const buyPrice = prices[dexes[i]];
        const sellPrice = prices[dexes[j]];
        const profit = (sellPrice - buyPrice) * 10000; // For $10k trade
        
        if (profit > maxProfit) {
          maxProfit = profit;
          bestPath = {
            buyDex: dexes[i],
            sellDex: dexes[j],
            profit: profit
          };
        }
      }
    }
    
    return bestPath;
  }

  async executeArbitrage(opportunity) {
    try {
      console.log(`⚡ Executing arbitrage: Buy on ${opportunity.buyDex}, Sell on ${opportunity.sellDex}`);
      
      // In production, would execute actual flash loan and swaps
      // For demo, just log and track profit
      this.profits.push({
        timestamp: new Date(),
        profit: opportunity.profit,
        type: 'arbitrage'
      });
      
      console.log(`✅ Arbitrage executed! Profit: $${opportunity.profit.toFixed(2)}`);
    } catch (error) {
      console.error('Arbitrage execution failed:', error);
    }
  }

  async harvestYields() {
    console.log('🌾 Harvesting yields...');
    
    // Check which strategies need harvesting
    const strategies = await this.getActiveStrategies();
    
    for (const strategy of strategies) {
      const pendingRewards = await this.getPendingRewards(strategy);
      
      if (pendingRewards > 10) { // Min $10 to harvest
        console.log(`Harvesting ${pendingRewards} from ${strategy.name}`);
        // await this.harvest(strategy);
      }
    }
  }

  async rebalanceStrategies() {
    console.log('⚖️ Checking strategy rebalancing...');
    
    // Get current allocations vs target
    const currentAllocations = await this.getCurrentAllocations();
    const targetAllocations = await this.getTargetAllocations();
    
    const rebalanceNeeded = this.calculateRebalance(currentAllocations, targetAllocations);
    
    if (rebalanceNeeded.length > 0) {
      console.log('Rebalancing needed:', rebalanceNeeded);
      // Execute rebalancing transactions
    }
  }

  async checkLiquidations() {
    console.log('🔴 Checking for liquidation opportunities...');
    
    // Monitor lending protocols for underwater positions
    const protocols = ['aave', 'compound', 'maker'];
    
    for (const protocol of protocols) {
      const positions = await this.getUnderwaterPositions(protocol);
      
      for (const position of positions) {
        if (position.healthFactor < 1.0) {
          console.log(`⚠️ Liquidation opportunity found on ${protocol}!`);
          console.log(`Position: ${position.user}, Health: ${position.healthFactor}`);
          
          // Calculate profitability
          const profit = this.calculateLiquidationProfit(position);
          if (profit > 100) { // Min $100 profit
            // await this.executeLiquidation(position);
            console.log(`Would liquidate for $${profit} profit`);
          }
        }
      }
    }
  }

  async getActiveStrategies() {
    // Fetch from API or contracts
    return [
      { name: 'Aave USDC', address: '0x...', chain: 'ethereum' },
      { name: 'Curve 3Pool', address: '0x...', chain: 'ethereum' }
    ];
  }

  async getPendingRewards(strategy) {
    // Would query actual contracts
    return Math.random() * 100; // Random rewards for demo
  }

  async getCurrentAllocations() {
    return {
      aave: 30,
      compound: 25,
      curve: 45
    };
  }

  async getTargetAllocations() {
    return {
      aave: 33.3,
      compound: 33.3,
      curve: 33.3
    };
  }

  calculateRebalance(current, target) {
    const rebalance = [];
    
    for (const protocol in target) {
      const diff = target[protocol] - (current[protocol] || 0);
      if (Math.abs(diff) > 5) { // 5% threshold
        rebalance.push({
          protocol,
          action: diff > 0 ? 'increase' : 'decrease',
          amount: Math.abs(diff)
        });
      }
    }
    
    return rebalance;
  }

  async getUnderwaterPositions(protocol) {
    // In production, would query The Graph or protocol directly
    // Mock data for demo
    return [
      {
        user: '0x' + Math.random().toString(16).substr(2, 40),
        healthFactor: Math.random() * 0.5 + 0.7, // 0.7 - 1.2
        collateral: Math.random() * 100000,
        debt: Math.random() * 80000
      }
    ];
  }

  calculateLiquidationProfit(position) {
    const liquidationBonus = 0.05; // 5% bonus typical
    return position.collateral * liquidationBonus;
  }

  async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  stop() {
    console.log('🛑 Stopping bot...');
    this.isRunning = false;
    
    // Print profit summary
    const totalProfit = this.profits.reduce((sum, p) => sum + p.profit, 0);
    console.log(`\n📊 Session Summary:`);
    console.log(`Total Profit: $${totalProfit.toFixed(2)}`);
    console.log(`Transactions: ${this.profits.length}`);
  }
}

// Main execution
const bot = new KeeperBot();

// Handle graceful shutdown
process.on('SIGINT', () => {
  bot.stop();
  process.exit(0);
});

// Start the bot
bot.start().catch(console.error);