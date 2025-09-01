import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import Web3Modal from 'web3modal';
import WalletConnectProvider from '@walletconnect/web3-provider';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const App = () => {
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [strategies, setStrategies] = useState([]);
  const [userPositions, setUserPositions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [gasPrices, setGasPrices] = useState({});

  const providerOptions = {
    walletconnect: {
      package: WalletConnectProvider,
      options: {
        infuraId: process.env.REACT_APP_INFURA_ID
      }
    }
  };

  const web3Modal = new Web3Modal({
    network: "mainnet",
    cacheProvider: true,
    providerOptions,
    theme: "dark"
  });

  useEffect(() => {
    fetchStrategies();
    fetchGasPrices();
    const interval = setInterval(fetchGasPrices, 30000); // Update gas every 30s
    return () => clearInterval(interval);
  }, []);

  const connectWallet = async () => {
    try {
      const provider = await web3Modal.connect();
      const web3Provider = new ethers.providers.Web3Provider(provider);
      const signer = web3Provider.getSigner();
      const address = await signer.getAddress();
      const network = await web3Provider.getNetwork();
      
      setAccount(address);
      setChainId(network.chainId);
      
      toast.success(`Connected: ${address.slice(0,6)}...${address.slice(-4)}`);
      
      // Load user positions
      fetchUserPositions(address);
      
      // Setup event listeners
      provider.on("accountsChanged", (accounts) => {
        setAccount(accounts[0]);
        fetchUserPositions(accounts[0]);
      });
      
      provider.on("chainChanged", (chainId) => {
        window.location.reload();
      });
    } catch (error) {
      console.error("Connection failed:", error);
      toast.error("Failed to connect wallet");
    }
  };

  const fetchStrategies = async () => {
    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/strategies`);
      const data = await res.json();
      setStrategies(data.data);
    } catch (error) {
      console.error("Failed to fetch strategies:", error);
    }
  };

  const fetchUserPositions = async (address) => {
    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/positions/${address}`);
      const data = await res.json();
      setUserPositions(data.data);
    } catch (error) {
      console.error("Failed to fetch positions:", error);
    }
  };

  const fetchGasPrices = async () => {
    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/gas-prices`);
      const data = await res.json();
      setGasPrices(data.data);
    } catch (error) {
      console.error("Failed to fetch gas prices:", error);
    }
  };

  const handleDeposit = async () => {
    if (!selectedStrategy || !depositAmount) {
      toast.error("Select strategy and enter amount");
      return;
    }

    setLoading(true);
    try {
      // In real app, would approve and deposit to contract
      const txData = {
        user_address: account,
        strategy_id: selectedStrategy.id,
        amount: ethers.utils.parseUnits(depositAmount, 6).toString(), // USDC has 6 decimals
        tx_hash: "0x" + Math.random().toString(16).substr(2, 64) // mock tx hash
      };

      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/deposit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(txData)
      });

      if (res.ok) {
        toast.success("Deposit successful! 🚀");
        setDepositAmount('');
        fetchUserPositions(account);
      } else {
        throw new Error("Deposit failed");
      }
    } catch (error) {
      console.error("Deposit error:", error);
      toast.error("Deposit failed");
    } finally {
      setLoading(false);
    }
  };

  const getChainName = (id) => {
    const chains = {
      1: "Ethereum",
      56: "BSC",
      137: "Polygon",
      42161: "Arbitrum"
    };
    return chains[id] || "Unknown";
  };

  const formatAPY = (apy) => {
    return `${apy.toFixed(2)}%`;
  };

  const formatTVL = (tvl) => {
    if (tvl >= 1000000) return `$${(tvl / 1000000).toFixed(1)}M`;
    if (tvl >= 1000) return `$${(tvl / 1000).toFixed(1)}K`;
    return `$${tvl.toFixed(0)}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
      <ToastContainer position="top-right" theme="dark" />
      
      {/* Header */}
      <header className="border-b border-purple-800/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <span className="text-3xl">🚀</span>
            <h1 className="text-2xl font-bold text-white">
              DeFi Yield <span className="text-purple-400">Aggregator</span>
            </h1>
          </div>
          
          <div className="flex items-center space-x-4">
            {chainId && (
              <span className="text-sm text-gray-400">
                {getChainName(chainId)}
              </span>
            )}
            
            {account ? (
              <button className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-lg text-white font-medium transition-colors">
                {account.slice(0,6)}...{account.slice(-4)}
              </button>
            ) : (
              <button 
                onClick={connectWallet}
                className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-6 py-2 rounded-lg text-white font-medium transition-all transform hover:scale-105"
              >
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Gas Tracker */}
      <div className="bg-gray-800/50 backdrop-blur-sm py-2">
        <div className="container mx-auto px-4 flex space-x-6 text-sm">
          {Object.entries(gasPrices).map(([chain, prices]) => (
            <div key={chain} className="flex items-center space-x-2">
              <span className="text-gray-400">{chain}:</span>
              <span className="text-green-400">⚡ {prices.fast} gwei</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-purple-800/30">
            <h3 className="text-gray-400 text-sm mb-2">Total Value Locked</h3>
            <p className="text-3xl font-bold text-white">$23.4M</p>
            <span className="text-green-400 text-sm">↑ 12.3%</span>
          </div>
          
          <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-purple-800/30">
            <h3 className="text-gray-400 text-sm mb-2">Average APY</h3>
            <p className="text-3xl font-bold text-purple-400">18.7%</p>
            <span className="text-gray-400 text-sm">Across all strategies</span>
          </div>
          
          <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-purple-800/30">
            <h3 className="text-gray-400 text-sm mb-2">Your Positions</h3>
            <p className="text-3xl font-bold text-white">{userPositions.length}</p>
            <span className="text-gray-400 text-sm">Active strategies</span>
          </div>
        </div>

        {/* Strategies Table */}
        <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl border border-purple-800/30 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-700">
            <h2 className="text-xl font-bold text-white">Available Strategies</h2>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-900/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                    Protocol
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                    Chain
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                    APY
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                    TVL
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                    Risk
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {strategies.map((strategy, idx) => (
                  <tr key={idx} className="hover:bg-gray-700/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-white">{strategy.name}</div>
                      <div className="text-xs text-gray-400">{strategy.protocol}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-300">{strategy.chain}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-green-400">
                        {formatAPY(strategy.apy)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-300">
                        {formatTVL(strategy.tvl)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        strategy.risk_score <= 3 ? 'bg-green-900/50 text-green-400' :
                        strategy.risk_score <= 6 ? 'bg-yellow-900/50 text-yellow-400' :
                        'bg-red-900/50 text-red-400'
                      }`}>
                        {strategy.risk_score}/10
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => setSelectedStrategy(strategy)}
                        className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-lg text-white text-sm font-medium transition-colors"
                        disabled={!account}
                      >
                        Deposit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Deposit Modal */}
        {selectedStrategy && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-gray-800 rounded-xl p-6 max-w-md w-full mx-4 border border-purple-800/50">
              <h3 className="text-xl font-bold text-white mb-4">
                Deposit to {selectedStrategy.name}
              </h3>
              
              <div className="space-y-4">
                <div>
                  <label className="text-sm text-gray-400">Amount (USDC)</label>
                  <input
                    type="number"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="w-full bg-gray-700 rounded-lg px-4 py-2 text-white mt-1"
                    placeholder="0.00"
                  />
                </div>
                
                <div className="bg-gray-700/50 rounded-lg p-3 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Expected APY</span>
                    <span className="text-green-400">{formatAPY(selectedStrategy.apy)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Protocol</span>
                    <span className="text-white">{selectedStrategy.protocol}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Risk Score</span>
                    <span className="text-yellow-400">{selectedStrategy.risk_score}/10</span>
                  </div>
                </div>
                
                <div className="flex space-x-3">
                  <button
                    onClick={handleDeposit}
                    disabled={loading || !depositAmount}
                    className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-4 py-2 rounded-lg text-white font-medium transition-all disabled:opacity-50"
                  >
                    {loading ? "Processing..." : "Confirm Deposit"}
                  </button>
                  <button
                    onClick={() => setSelectedStrategy(null)}
                    className="flex-1 bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded-lg text-white font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;