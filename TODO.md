# TODO

## High Priority 🔥
- [ ] Finish frontend wallet integration (web3modal is being weird)
- [ ] Add actual contract addresses (using testnet for now)
- [ ] Fix gas estimation - always off by like 20%
- [ ] Implement slippage protection properly

## Smart Contracts
- [ ] Audit the YieldAggregator contract (definitely has bugs)
- [ ] Add emergency pause that actually works
- [ ] Implement timelocks on admin functions
- [ ] Flash loan protection (getting sandwiched on testnet lol)
- [ ] Add reentrancy guards everywhere

## Backend Stuff
- [ ] Replace mock APY data with real protocol queries
- [ ] Set up proper WebSocket connections for real-time updates
- [ ] Add Redis caching (MongoDB queries are slow af)
- [ ] Implement rate limiting on API endpoints
- [ ] Add authentication (anyone can call endpoints rn)

## Keeper Bot
- [ ] Connect to actual flashloan contracts
- [ ] Implement MEV protection (we're prob getting frontrun)
- [ ] Add Telegram notifications for big arbs
- [ ] Gas price optimization (spending too much on failed txs)
- [ ] Multi-chain monitoring

## Frontend
- [ ] Dark mode toggle (everyone wants this)
- [ ] Mobile responsive (looks terrible on phone)
- [ ] Add charts with TradingView or something
- [ ] Position history / PnL tracking
- [ ] ENS name resolution

## DevOps
- [ ] Docker setup for easy deployment
- [ ] CI/CD pipeline
- [ ] Monitoring with Grafana
- [ ] Error tracking (Sentry?)

## Random Ideas
- [ ] Add leveraged yield farming? (risky but high APY)
- [ ] Build a Telegram bot interface
- [ ] Create a points/reward system
- [ ] NFT badges for big depositors?
- [ ] DAO governance token (everyone's doing it)

## Known Bugs 🐛
- Gas estimation is completely wrong sometimes
- Keeper bot crashes when RPC rate limits hit
- Frontend doesn't update positions automatically
- Harvest function might be broken (needs testing)
- WebSocket disconnects randomly

## Notes
- Using Alchemy for mainnet, Infura keeps rate limiting
- Hardhat forking is super slow, might switch to Foundry
- Need to add more comments to contracts for audit
- Should probably add unit tests at some point...