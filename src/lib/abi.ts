import type { Abi } from "viem";
import beaconAbi from "@/lib/contracts/beacon-abi.json";

/** SettlixBeacon, from the forge build (scripts/contracts-artifacts.mjs). */
export const BEACON_ABI = beaconAbi as Abi;
