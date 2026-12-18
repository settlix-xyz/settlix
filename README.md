# SETTLIX

A Robinhood Chain confirmation arrives in about a second, and it comes from the sequencer. For a large trade, an OTC fill or a settlement between desks, the question that matters comes later: has the block holding the transaction been posted to Ethereum, and has Ethereum made it final? SETTLIX answers that for any transaction hash, with the batch number and the Ethereum transaction you can open yourself.

Your trade is in a Robinhood Chain block. Has that block been posted to the parent chain yet, and is it final? SETTLIX answers for any transaction. Paste a transaction hash. Three stages, three times, read from Robinhood Chain and Ethereum.

## Read this before anything else

This repository is the working code behind https://settlix.xyz.

- **What runs today:** the three-stage trace for any transaction (`/tx/<hash>` and the home page), "Trace a real tx" (picks a recent final transaction and traces it in your browser, no wallet), the posting board with an hourly history, the batch list, and a check that the rollup on Ethereum still points at the addresses the site reads.
- **Where the data comes from:** the Robinhood Chain node (NodeInterface `getL1Confirmations` and `findBatchContainingBlock`), the rollup's SequencerInbox on Ethereum (`SequencerBatchDelivered` logs), and Ethereum's `finalized` block. Every value links to a public explorer.
- **The contract:** `SettlixBeacon` keeps batch checkpoints on Robinhood Chain and lets anyone record a block's stage. It is **deployed on Robinhood Chain** and its source is verified on the explorer; no checkpoint has been written yet. The checkpoints will be written by one publisher key run by the team; the contract cannot read Ethereum, so each checkpoint is the publisher's statement, and the site compares every checkpoint with both chains.
- **Planned, not built:** "your tx is final" notifications and a trace API with higher limits (token features, Concept).
- **What nothing here claims:** a final result says Ethereum finalized the block that holds the batch, as read at that moment. It is not a guarantee about the transaction, SETTLIX does not settle, hold or move anything, and withdrawals to Ethereum still wait the rollup's challenge window (about 6.4 days). $STLX has no promised value.

## Layout

| Path | What it is |
|---|---|
| `src/app/` | Pages and API routes (Next.js App Router). |
| `src/components/` | Interface components (hero diagram, stage cards, wallet dialog, record panel). |
| `src/config/` | `brand.ts` (name, ticker, token address, links), `chainfacts.ts` (addresses read from the chains), `contracts.ts` (SettlixBeacon address and parameters). |
| `src/lib/` | `settle.ts` (every chain read for a trace, shared by server, browser and publisher), the RPC relay, rate limits, and the code the tests cover. |
| `contracts/` | `SettlixBeacon.sol` and Foundry tests (unit, hostile, fuzz, invariant, mainnet fork). |
| `publisher/` | The script that writes checkpoints and finality to the contract (run by the operator; has a dry-run mode). |
| `scripts/` | `verify-deployment`, the explorer verification kit, contract artifacts, the anvil end-to-end setup and browser suite. |
| `public/` | Wallet logos and brand images. |

## Run the tests

Node.js 20 or newer.

```
npm install
npm run typecheck
npm test
```

Contracts use [Foundry](https://book.getfoundry.sh/):

```
cd contracts
bash setup.sh
forge test --no-match-contract Fork
```

The fork test reads real batches from Robinhood Chain: `forge test --fork-url <Robinhood Chain RPC> --evm-version cancun --match-contract Fork`.

### What was checked for this snapshot

2026-12-13 (UTC), Node.js 25.8, forge 1.5.1, solc 0.8.30: `npm run typecheck` exit 0; `npm test` 35 pass / 0 fail; `npm run build` 23 routes; `forge test` 40 passed (35 unit and hostile, 3 fuzz at 512 runs, 2 invariants at 64 runs × 48 calls); fork suite 2 passed against real batches 445,931 and 445,932. Browser runs: the mainnet suite (one-click trace, transaction page, wallet dialog with injected test wallets, add network, layout at 360–1440 px) and the local-chain suite (deploy on an anvil fork of Robinhood Chain, a checkpoint planned from real mainnet data by the publisher code, record Posted, move finality, record Final) — 23 and 8 checks passed. `verify-deployment` passed against the anvil deployment.

2026-12-14 (UTC), after the publisher cadence change: `npm run typecheck` exit 0; `npm test` 37 pass / 0 fail; `forge test` 40 passed; `npm run build` 23 routes; `npm run publisher -- --dry-run --once` read mainnet and printed a 260-byte sync. The browser suites were not re-run.

18 Dec 2026 (UTC), from a clean copy of this repository after `npm ci`: `npm run typecheck` exit 0; `npm test` 37 pass / 0 fail; `npm run build` exit 0; `forge test --no-match-contract Fork` 40 passed; `verify-deployment` passed every check against the deployed contract on Robinhood Chain. Not run: a checkpoint sync there.

## Look at the site

```
npm install
npm run build
npm start
```

Open http://localhost:7280. Everything works with no configuration: public Robinhood Chain and Ethereum endpoints and an in-memory store (check counts and lag history then reset on restart). Optional: `ROBINHOOD_RPC_URL` / `ETHEREUM_RPC_URL` (https URLs), `KV_REST_API_URL` + `KV_REST_API_TOKEN` or `REDIS_URL` (shared store), `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (32 hex; without it the WalletConnect row says "Not configured on this site yet").

## Contracts

| Contract | Address | Explorer |
|---|---|---|
| SettlixBeacon | `0x3ac4e29bf771bdd03e0da2df9611f84e59acd7b5` | [Blockscout](https://robinhoodchain.blockscout.com/address/0x3ac4e29bf771bdd03e0da2df9611f84e59acd7b5) |

SettlixBeacon keeps an append-only list of checkpoints: batch number, the last Robinhood Chain block in the batch, the Ethereum block and transaction that delivered it, and how far Ethereum has finalized. Only the publisher (one address fixed at deploy) can append; it cannot edit, delete or move anything backwards, cannot name a Robinhood Chain block that does not exist yet or an Ethereum block newer than the one the sequencer has seen, and cannot jump the batch number by more than 5,000. Anyone can call `record`, `recordWithHint` or `recordMany`: the stage written comes from the checkpoints, a wrong hint reverts, and records only move up (Posted, then Final) with no time window. It has no owner, no admin, no fee, no pause, no upgrade, and holds no funds.

The publisher runs one round every 10 minutes (`SETTLIX_INTERVAL_SEC`, default 600, minimum 60): one `sync` with the newest posted batch and Ethereum's finalized block when either is new. Writing every batch (about one every one to two minutes) was not chosen because of gas; a block posted after the latest round is covered by the next one, so a checkpoint says a block was posted no later than that write. Measured on 14 Dec 2026: a steady-state round (one checkpoint plus finality, 260 bytes of calldata) used 104,372 gas on an anvil fork of Robinhood Chain, and Robinhood Chain's NodeInterface `gasEstimateL1Component` gave 975 gas for the Ethereum data part of the same calldata, so about 105,347 gas per round. 144 rounds a day = 15,169,968 gas, about 0.0003 ETH a day at the 0.020018 gwei base fee read that day (about 0.009 ETH for 30 days). The first round costs more (169,690 gas measured) because it fills empty storage. Gas price and the Ethereum data part move with demand, so treat these as an estimate.

## Verify a deployment

```
npm run verify-deployment -- --beacon 0x… --tx 0x… --publisher 0x…
```

The script checks the chain id, that the creation transaction carries this repository's creation code (sha256 printed) and created that address, that the constructor arguments are the mainnet SequencerInbox and rollup and parent chain 1, that the contract's getters answer the same, and that the deployed runtime equals what this creation input produces. It prints PASS or FAIL per check.

## Add the network to your wallet

| Field | Value |
|---|---|
| Network | Robinhood Chain |
| Chain ID | 4663 |
| Currency | ETH |
| RPC | https://rpc.mainnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com |

The site offers to add it when you connect.

## Data sources and limits

- Robinhood Chain RPC: receipts, blocks, NodeInterface reads. Ethereum public RPCs: `SequencerBatchDelivered` logs in 1,000-block windows, block times, the `finalized` block.
- The board is cached 30 seconds; a posted batch's block range is cached for 30 days because it never changes. A source that does not answer shows "—" or "could not be read", never a guess.
- The expected finality time is an estimate from Ethereum's epoch rule; the final flag itself comes only from the `finalized` block.
- RPC errors reach the browser as fixed strings only ("execution reverted" with hex data, or "RPC refused the request").
- Withdrawals to Ethereum are not tracked; the rollup's challenge window (`confirmPeriodBlocks` = 45,818 Ethereum blocks) is stated separately.

## Token

$STLX is the SETTLIX token on Robinhood Chain. Contract address: `0x77E738cF03b6c86bC4b631dBdC23968C500bffa9` (also on https://settlix.xyz/token). Any other address is not ours. It has no promised value. Token features ("your tx is final" notifications, a trace API paid in $STLX) are a Concept and not built; tracing stays free.

## Deploy your own

1. Build with the included `Dockerfile` (port 7280, health check `/api/health`) or any Next.js host (preset Next.js, root `./`).
2. Optional variables:

| Variable | What it is for | Format |
|---|---|---|
| `ROBINHOOD_RPC_URL` | server reads of Robinhood Chain | https URL |
| `NEXT_PUBLIC_ROBINHOOD_RPC_URL` | browser reads (public, no secret in it) | https URL |
| `ETHEREUM_RPC_URL` | server reads of Ethereum | https URL that accepts `eth_getLogs` over 1,000 blocks |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | shared store for rate limits, counts, history | REST URL + token |
| `REDIS_URL` | the same over TCP | `redis://` or `rediss://` |
| `STORE_KEY_PREFIX` | key prefix in a shared store | text, default `settlix:` |
| `TRUST_PROXY_HEADERS`, `TRUSTED_PROXY_HOPS`, `CLIENT_IP_HEADER` | client IP behind a proxy | `1`, an integer, a header name |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect | 32 hex characters |

3. After the deploy: `/` and `/api/health` answer 200, `/api/board` returns JSON.
4. Contract: deploy `SettlixBeacon(publisher, 0xbd0d173eeb87d57a09521c24388a12789f33ba96, 0x23a19d23e89166adedbdcb432518ab01e4272d94, 1)`, put the address, block and transaction into `src/config/contracts.ts`, run `npm run verify-deployment`, then run the publisher (`npm run publisher -- --dry-run --once` first; it needs `SETTLIX_BEACON` and `SETTLIX_PUBLISHER_KEY_PATH`, a path to a key file; it runs every 10 minutes unless `SETTLIX_INTERVAL_SEC` says otherwise). Fund the publisher key with about 0.01 ETH on Robinhood Chain (about a month at the rate measured above).

## Contributing

Fork the repository, branch from `main`, and run `npm run typecheck`, `npm test` and `npm run build`, and `bash setup.sh && forge test --no-match-contract Fork` in `contracts/` before opening a pull request. For a bug, open an issue with the expected and actual behavior and minimal steps. Keep private keys, seed phrases and environment values out of issues.

## Security

Please do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. In scope: the contract, the publisher, the API routes and the RPC relay; wallets, RPC providers and explorers are not. There is no bug bounty.

## Notices and license

This project's original code is released under the [MIT License](LICENSE). Fonts are self-hosted under the SIL Open Font License 1.1 (Instrument Sans, IBM Plex Mono, Barlow Semi Condensed; license texts in `src/fonts/`). Wallet logos belong to their projects and are used only to identify each wallet. The SETTLIX name, logo and artwork belong to the project and are not licensed for reuse as a brand.
