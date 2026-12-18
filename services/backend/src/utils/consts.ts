import { Chains } from '../types';

export const ERG_ID =
  '0000000000000000000000000000000000000000000000000000000000000000';
export const feeRatioDivisor = 10000;

export const TABLE_CHUNK_SIZE = 10;

export const SUPPORTED_CHAINS = Object.values(Chains);

export const ERC20_TRANSFER_GAS = 53000n;

export const HANDSHAKE_CONFIRMATION_TARGET = 6; // blocks
export const HANDSHAKE_FALLBACK_FEE_RATE = 0.05; // HNS/kB
export const HANDSHAKE_MINIMUM_FEE_RATIO = 1; // dollarydoos/vB (relay minimum)

export const DECRED_CONFIRMATION_TARGET = 6; // blocks
export const DECRED_FALLBACK_FEE_RATE = 0.0001; // DCR/kB (1000 bytes)
export const DECRED_MAX_FEE_RATE = 1; // DCR/kB upper sanity cap (100,000 atoms/byte)
export const DECRED_MINIMUM_FEE_RATIO = 10; // atoms/byte (relay minimum)
