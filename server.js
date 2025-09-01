const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const ethers = require('ethers');
const Redis = require('redis');
const cron = require('node-cron');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Redis for caching
const redisClient = Redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/defi-aggregator', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

// Web3 providers for different chains
const providers = {
  ethereum: new ethers.JsonRpcProvider(process.env.ETH_RPC || 'https://eth.llamarpc.com'),
  bsc: new ethers.JsonRpcProvider(process.env.BSC_RPC || 'https://bsc-dataseed.binance.org'),
  polygon: new ethers.JsonRpcProvider(process.env.POLYGON_RPC || 'https://polygon-rpc.com'),
  arbitrum: new ethers.JsonRpcProvider(process.env.ARB_RPC || 'https://arb1.arbitrum.io/rpc')
};

// Schemas
const StrategySchema = new mongoose.Schema({
  name: String,
  protocol: String,
  chain: String,
  apy: Number,
  tvl: Number,
  risk_score: Number,
  last_updated: { type: Date, default: Date.now }
});

const UserPositionSchema = new mongoose.Schema({
  user_address: String,
  strategy_id: String,
  amount: String,
  entry_time: Date,
  current_value: String,
  pnl: Number
});

const Strategy = mongoose.model('Strategy', StrategySchema);
const UserPosition = mongoose.model('UserPosition', UserPositionSchema);

// Routes
app.get('/api/strategies', async (req, res) => {
  try {
    const { chain, min_apy, sort_by } = req.query;
    
    let query = {};
    if (chain) query.chain = chain;
    if (min_apy) query.apy = { $gte: parseFloat(min_apy) };
    
    const strategies = await Strategy.find(query)
      .sort(sort_by || '-apy')
      .limit(20);
    
    res.json({ success: true, data: strategies });
  } catch (error) {
    console.error('Error fetching strategies:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/best-yield/:amount', async (req, res) => {
  try {
    const amount = req.params.amount;
    
    // TODO: implement complex yield optimization algo
    // for now just return highest APY
    const bestStrategy = await Strategy.findOne()
      .sort('-apy')
      .limit(1);
    
    if (!bestStrategy) {
      return res.status(404).json({ success: false, error: 'No strategies found' });
    }
    
    // Calculate estimated returns
    const estimatedYearly = (parseFloat(amount) * bestStrategy.apy) / 100;
    const estimatedDaily = estimatedYearly / 365;
    
    res.json({
      success: true,
      strategy: bestStrategy,
      estimated_returns: {
        daily: estimatedDaily.toFixed(2),
        monthly: (estimatedDaily * 30).toFixed(2),
        yearly: estimatedYearly.toFixed(2)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/deposit', async (req, res) => {
  try {
    const { user_address, strategy_id, amount, tx_hash } = req.body;
    
    // Verify transaction on chain (simplified)
    // In production, actually verify the tx
    
    const position = new UserPosition({
      user_address,
      strategy_id,
      amount,
      entry_time: new Date(),
      current_value: amount,
      pnl: 0
    });
    
    await position.save();
    
    res.json({ 
      success: true, 
      message: 'Deposit successful',
      position_id: position._id 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/positions/:address', async (req, res) => {
  try {
    const positions = await UserPosition.find({ 
      user_address: req.params.address 
    });
    
    // Calculate current values and PnL
    // This is simplified - real version would check on-chain
    const positionsWithPnL = positions.map(pos => {
      const randomPnL = (Math.random() * 20 - 5); // -5% to +15% for demo
      return {
        ...pos.toObject(),
        current_value: (parseFloat(pos.amount) * (1 + randomPnL/100)).toFixed(2),
        pnl: randomPnL.toFixed(2)
      };
    });
    
    res.json({ success: true, data: positionsWithPnL });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/gas-prices', async (req, res) => {
  try {
    const gasPrices = {};
    
    for (const [chain, provider] of Object.entries(providers)) {
      try {
        const gasPrice = await provider.getFeeData();
        gasPrices[chain] = {
          standard: ethers.formatUnits(gasPrice.gasPrice || 0, 'gwei'),
          fast: ethers.formatUnits((gasPrice.gasPrice || 0n) * 120n / 100n, 'gwei'),
          instant: ethers.formatUnits((gasPrice.gasPrice || 0n) * 150n / 100n, 'gwei')
        };
      } catch (err) {
        console.log(`Failed to get gas for ${chain}:`, err.message);
        gasPrices[chain] = { standard: 'N/A', fast: 'N/A', instant: 'N/A' };
      }
    }
    
    res.json({ success: true, data: gasPrices });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    uptime: process.uptime(),
    timestamp: new Date().toISOString() 
  });
});

// Cron job to update APYs every hour
cron.schedule('0 * * * *', async () => {
  console.log('Updating APY data...');
  // TODO: Fetch real APY data from protocols
  // For now just add some variance
  
  const strategies = await Strategy.find();
  for (const strategy of strategies) {
    // Add some random variance to simulate real changes
    const variance = (Math.random() - 0.5) * 2; // -1% to +1%
    strategy.apy = Math.max(0, strategy.apy + variance);
    await strategy.save();
  }
  console.log('APY update complete');
});

// Seed some initial data if DB is empty
async function seedDatabase() {
  const count = await Strategy.countDocuments();
  if (count === 0) {
    console.log('Seeding database with initial strategies...');
    
    const protocols = [
      { name: 'Aave USDC', protocol: 'Aave', chain: 'ethereum', apy: 4.2, tvl: 5000000, risk_score: 2 },
      { name: 'Compound USDT', protocol: 'Compound', chain: 'ethereum', apy: 3.8, tvl: 3000000, risk_score: 2 },
      { name: 'Curve 3Pool', protocol: 'Curve', chain: 'ethereum', apy: 5.5, tvl: 8000000, risk_score: 3 },
      { name: 'Yearn USDC', protocol: 'Yearn', chain: 'ethereum', apy: 7.2, tvl: 2000000, risk_score: 4 },
      { name: 'PancakeSwap BUSD-USDT', protocol: 'PancakeSwap', chain: 'bsc', apy: 12.5, tvl: 1500000, risk_score: 5 },
      { name: 'QuickSwap MATIC-USDC', protocol: 'QuickSwap', chain: 'polygon', apy: 18.3, tvl: 800000, risk_score: 6 },
      { name: 'GMX GLP', protocol: 'GMX', chain: 'arbitrum', apy: 23.7, tvl: 4000000, risk_score: 7 },
      { name: 'Balancer WETH-USDC', protocol: 'Balancer', chain: 'ethereum', apy: 9.1, tvl: 2500000, risk_score: 4 }
    ];
    
    await Strategy.insertMany(protocols);
    console.log('Database seeded successfully');
  }
}

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 DeFi Yield Aggregator API running on port ${PORT}`);
  
  try {
    await mongoose.connection;
    console.log('✅ MongoDB connected');
    await seedDatabase();
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
  }
  
  // Connect to Redis
  redisClient.connect().then(() => {
    console.log('✅ Redis connected');
  }).catch(err => {
    console.log('⚠️  Redis connection failed:', err.message);
  });
});