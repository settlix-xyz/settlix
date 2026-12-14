/*
 * Publisher cadence, one source for the publisher's default, the site copy and llms.txt.
 * Decision (14 Dec 2026): one round every 10 minutes, not one write per batch.
 * Cost, measured 14 Dec 2026 (README, "Contracts"): a steady-state sync (one checkpoint + finality, 260 bytes of calldata) used
 * 104,372 gas on an anvil fork of Robinhood Chain, plus 975 gas for the Ethereum data component (NodeInterface
 * gasEstimateL1Component on mainnet) = 105,347 gas; 144 rounds a day = 15,169,968 gas, about 0.0003 ETH a day at the
 * 0.020018 gwei base fee read the same day.
 */
export const PUBLISH_EVERY_MIN = 10;
export const PUBLISH_EVERY_SEC = PUBLISH_EVERY_MIN * 60;
export const MIN_INTERVAL_SEC = 60;

/** SETTLIX_INTERVAL_SEC -> seconds between rounds. Unset, empty or not a whole number -> the 10-minute default; below 60 -> 60. */
export function intervalSec(raw: string | undefined): number {
  const v = (raw ?? "").trim();
  if (!/^\d{1,9}$/.test(v)) return PUBLISH_EVERY_SEC;
  return Math.max(MIN_INTERVAL_SEC, Number(v));
}

export const PUBLISHER_CADENCE = `The publisher writes the newest posted batch and Ethereum finality about every ${PUBLISH_EVERY_MIN} minutes, one sync transaction per round, so a block posted after the latest round is covered by the next one.`;
