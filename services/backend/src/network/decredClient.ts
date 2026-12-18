import axios, { AxiosInstance } from 'axios';

import { AbstractLogger } from '@rosen-bridge/abstract-logger';
import JsonBigInt from '@rosen-bridge/json-bigint';

import {
  DECRED_CONFIRMATION_TARGET,
  DECRED_FALLBACK_FEE_RATE,
  DECRED_MAX_FEE_RATE,
  DECRED_MINIMUM_FEE_RATIO,
} from '../utils/consts';

export class DecredClient {
  private readonly client: AxiosInstance;

  constructor(
    baseURL: string,
    protected readonly logger?: AbstractLogger,
    timeout = 8000,
  ) {
    this.client = axios.create({
      baseURL,
      timeout,
    });
  }

  /**
   * gets the blockchain height from dcrdata native REST API
   * @returns the best block height
   */
  getHeight = async (): Promise<number> => {
    const baseError = `Failed to fetch current height from Decred dcrdata: `;
    try {
      const response = await this.client.get<number | string>(
        '/api/block/best/height',
      );
      const raw = response.data;
      const isValidHeight =
        (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0) ||
        (typeof raw === 'string' && /^\d+$/.test(raw.trim()));
      if (!isValidHeight) {
        throw Error(
          baseError +
            `invalid height response [${JsonBigInt.stringify(response.data)}]`,
        );
      }
      const height = Number(typeof raw === 'string' ? raw.trim() : raw);
      if (!Number.isSafeInteger(height)) {
        throw Error(
          baseError +
            `unsafe height response [${JsonBigInt.stringify(response.data)}]`,
        );
      }
      this.logger?.debug(`Fetched Decred height: ${height}`);
      return height;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      if (e.response) {
        throw Error(baseError + `${JsonBigInt.stringify(e.response.data)}`);
      }
      if (e instanceof Error && e.message.startsWith(baseError)) {
        throw e;
      }
      throw Error(baseError + e.message);
    }
  };

  /**
   * gets the estimated fee ratio from dcrdata Insight API
   * @returns the fee ratio in atoms per byte
   */
  getFeeRatio = async (): Promise<number> => {
    const baseError = `Failed to get fee ratio from Decred dcrdata: `;
    try {
      const response = await this.client.get<Record<string, number>>(
        `/insight/api/utils/estimatefee?nbBlocks=${DECRED_CONFIRMATION_TARGET}`,
      );
      const estimates = response.data;
      const targetKey = String(DECRED_CONFIRMATION_TARGET);
      let rawRate =
        estimates &&
        typeof estimates === 'object' &&
        Object.prototype.hasOwnProperty.call(estimates, targetKey)
          ? estimates[targetKey]
          : undefined;
      if (
        typeof rawRate !== 'number' &&
        estimates &&
        typeof estimates === 'object'
      ) {
        const firstNumeric = Object.values(estimates).find(
          (val) => typeof val === 'number',
        );
        rawRate = firstNumeric;
      }

      if (
        typeof rawRate === 'number' &&
        Number.isFinite(rawRate) &&
        rawRate > DECRED_MAX_FEE_RATE
      ) {
        throw Error(
          `Decred estimatefee rate [${rawRate}] exceeds maximum allowed [${DECRED_MAX_FEE_RATE}] DCR/kB`,
        );
      }

      // Fall back to relay minimum when estimator reports unavailable (<= 0 or missing)
      const estimatedFeeRate =
        typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate > 0
          ? rawRate
          : DECRED_FALLBACK_FEE_RATE;

      // Convert from DCR/kB (1000 bytes, 1 DCR = 10^8 atoms) to atoms/byte.
      const feePerByte = Math.round(estimatedFeeRate * 1e8) / 1000;
      if (!Number.isFinite(feePerByte)) {
        throw Error(
          `Computed non-finite Decred feePerByte from raw=${rawRate}`,
        );
      }

      // Clamp to relay minimum so generated payouts are never rejected as underpaying
      const result = Math.max(feePerByte, DECRED_MINIMUM_FEE_RATIO);
      this.logger?.debug(
        `Fetched Decred fee ratio: ${result} atoms/byte (raw=${rawRate})`,
      );
      return result;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
      if (e.response) {
        throw Error(baseError + `${JsonBigInt.stringify(e.response.data)}`);
      }
      throw Error(baseError + e.message);
    }
  };
}
