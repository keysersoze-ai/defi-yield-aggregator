// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title YieldAggregator
 * @dev Main contract for yield aggregation across protocols
 * @author keysersoze-ai
 */
contract YieldAggregator is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    
    struct Strategy {
        address protocol;
        uint256 allocation; // basis points (10000 = 100%)
        bool active;
        uint256 totalDeposited;
    }
    
    struct UserInfo {
        uint256 amount;
        uint256 rewardDebt;
        uint256 lastDepositTime;
    }
    
    mapping(uint256 => Strategy) public strategies;
    mapping(address => mapping(uint256 => UserInfo)) public userInfo;
    mapping(address => bool) public whitelistedTokens;
    
    uint256 public totalStrategies;
    uint256 public performanceFee = 1000; // 10%
    uint256 public constant MAX_FEE = 2000; // 20% max
    uint256 public constant PRECISION = 10000;
    
    address public treasury;
    bool public paused;
    
    event Deposit(address indexed user, uint256 indexed strategyId, uint256 amount);
    event Withdraw(address indexed user, uint256 indexed strategyId, uint256 amount);
    event Harvest(uint256 indexed strategyId, uint256 yield);
    event StrategyAdded(uint256 indexed strategyId, address protocol);
    
    modifier notPaused() {
        require(!paused, "Contract is paused");
        _;
    }
    
    constructor(address _treasury) {
        treasury = _treasury;
    }
    
    function deposit(uint256 _strategyId, address _token, uint256 _amount) 
        external 
        nonReentrant 
        notPaused 
    {
        require(strategies[_strategyId].active, "Strategy not active");
        require(whitelistedTokens[_token], "Token not whitelisted");
        require(_amount > 0, "Amount must be > 0");
        
        IERC20(_token).safeTransferFrom(msg.sender, address(this), _amount);
        
        UserInfo storage user = userInfo[msg.sender][_strategyId];
        
        // Auto harvest if user has existing position
        if (user.amount > 0) {
            _harvest(_strategyId, msg.sender);
        }
        
        user.amount += _amount;
        user.lastDepositTime = block.timestamp;
        strategies[_strategyId].totalDeposited += _amount;
        
        // TODO: Actually deposit to protocol
        // For now just hold in contract
        
        emit Deposit(msg.sender, _strategyId, _amount);
    }
    
    function withdraw(uint256 _strategyId, uint256 _amount) 
        external 
        nonReentrant 
    {
        UserInfo storage user = userInfo[msg.sender][_strategyId];
        require(user.amount >= _amount, "Insufficient balance");
        
        _harvest(_strategyId, msg.sender);
        
        user.amount -= _amount;
        strategies[_strategyId].totalDeposited -= _amount;
        
        // TODO: Withdraw from actual protocol
        // For demo, assuming USDC
        // IERC20(usdcAddress).safeTransfer(msg.sender, _amount);
        
        emit Withdraw(msg.sender, _strategyId, _amount);
    }
    
    function _harvest(uint256 _strategyId, address _user) internal {
        UserInfo storage user = userInfo[_user][_strategyId];
        
        if (user.amount == 0) return;
        
        // Calculate yield (simplified - would integrate with actual protocols)
        uint256 timePassed = block.timestamp - user.lastDepositTime;
        uint256 apy = 1200; // 12% APY hardcoded for demo
        
        uint256 yield = (user.amount * apy * timePassed) / (365 days * PRECISION);
        
        if (yield > 0) {
            uint256 fee = (yield * performanceFee) / PRECISION;
            uint256 userYield = yield - fee;
            
            // TODO: Transfer actual yield tokens
            // IERC20(rewardToken).safeTransfer(_user, userYield);
            // IERC20(rewardToken).safeTransfer(treasury, fee);
            
            emit Harvest(_strategyId, yield);
        }
        
        user.lastDepositTime = block.timestamp;
    }
    
    function addStrategy(address _protocol, uint256 _allocation) 
        external 
        onlyOwner 
    {
        strategies[totalStrategies] = Strategy({
            protocol: _protocol,
            allocation: _allocation,
            active: true,
            totalDeposited: 0
        });
        
        emit StrategyAdded(totalStrategies, _protocol);
        totalStrategies++;
    }
    
    function setStrategyStatus(uint256 _strategyId, bool _active) 
        external 
        onlyOwner 
    {
        strategies[_strategyId].active = _active;
    }
    
    function whitelistToken(address _token, bool _whitelist) 
        external 
        onlyOwner 
    {
        whitelistedTokens[_token] = _whitelist;
    }
    
    function setPerformanceFee(uint256 _fee) 
        external 
        onlyOwner 
    {
        require(_fee <= MAX_FEE, "Fee too high");
        performanceFee = _fee;
    }
    
    function pause() external onlyOwner {
        paused = true;
    }
    
    function unpause() external onlyOwner {
        paused = false;
    }
    
    // Emergency withdraw - only owner, sends all funds to treasury
    function emergencyWithdraw(address _token) 
        external 
        onlyOwner 
    {
        uint256 balance = IERC20(_token).balanceOf(address(this));
        IERC20(_token).safeTransfer(treasury, balance);
    }
    
    function getUserPosition(address _user, uint256 _strategyId) 
        external 
        view 
        returns (uint256 amount, uint256 pendingYield) 
    {
        UserInfo memory user = userInfo[_user][_strategyId];
        amount = user.amount;
        
        if (amount > 0) {
            uint256 timePassed = block.timestamp - user.lastDepositTime;
            uint256 apy = 1200; // 12% APY
            pendingYield = (amount * apy * timePassed) / (365 days * PRECISION);
        }
    }
}