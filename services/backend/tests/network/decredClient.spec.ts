import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DecredClient } from '../../src/network/decredClient';

describe('DecredClient', () => {
  const mockGet = vi.fn();

  beforeEach(() => {
    vi.spyOn(axios, 'create').mockReturnValue({
      get: mockGet,
    } as unknown as ReturnType<typeof axios.create>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockGet.mockReset();
  });

  describe('getHeight', () => {
    /**
     * @target DecredClient.getHeight should return integer best block height
     * @dependencies
     * - axios
     * @scenario
     * - mock GET /api/block/best/height returning 950123
     * @expected
     * - returns 950123
     */
    it('should return integer best block height', async () => {
      mockGet.mockResolvedValueOnce({ data: 950123 });
      const client = new DecredClient('https://data.dcr.pw');

      const height = await client.getHeight();
      expect(height).toEqual(950123);
      expect(mockGet).toHaveBeenCalledWith('/api/block/best/height');
    });

    /**
     * @target DecredClient.getHeight should reject non-integer or negative responses
     * @dependencies
     * - axios
     * @scenario
     * - mock GET /api/block/best/height returning -1
     * @expected
     * - rejects with descriptive error
     */
    it('should reject invalid height responses', async () => {
      mockGet
        .mockResolvedValueOnce({ data: -1 })
        .mockResolvedValueOnce({ data: '' })
        .mockResolvedValueOnce({ data: null });
      const client = new DecredClient('https://data.dcr.pw');

      expect(axios.create).toHaveBeenCalledWith({
        baseURL: 'https://data.dcr.pw',
        timeout: 8000,
      });
      await expect(client.getHeight()).rejects.toThrow(
        /Failed to fetch current height from Decred dcrdata/,
      );
      await expect(client.getHeight()).rejects.toThrow(
        /Failed to fetch current height from Decred dcrdata/,
      );
      await expect(client.getHeight()).rejects.toThrow(
        /Failed to fetch current height from Decred dcrdata/,
      );
    });
  });

  describe('getFeeRatio', () => {
    /**
     * @target DecredClient.getFeeRatio should convert DCR/kB into atoms/byte
     * @dependencies
     * - axios
     * @scenario
     * - mock GET /insight/api/utils/estimatefee?nbBlocks=6 returning {"6": 0.00025}
     * @expected
     * - returns 25 atoms/byte
     */
    it('should convert DCR/kB to atoms/byte', async () => {
      mockGet.mockResolvedValueOnce({ data: { '6': 0.00025 } });
      const client = new DecredClient('https://data.dcr.pw');

      const ratio = await client.getFeeRatio();
      expect(ratio).toEqual(25);
      expect(mockGet).toHaveBeenCalledWith(
        '/insight/api/utils/estimatefee?nbBlocks=6',
      );
    });

    /**
     * @target DecredClient.getFeeRatio should clamp sub-relay estimates to 10 atoms/byte
     * @dependencies
     * - axios
     * @scenario
     * - mock estimatefee returning {"6": 0.00005} (5 atoms/byte)
     * @expected
     * - returns relay minimum floor of 10 atoms/byte
     */
    it('should clamp estimates below relay minimum to 10 atoms/byte', async () => {
      mockGet.mockResolvedValueOnce({ data: { '6': 0.00005 } });
      const client = new DecredClient('https://data.dcr.pw');

      const ratio = await client.getFeeRatio();
      expect(ratio).toEqual(10);
    });

    /**
     * @target DecredClient.getFeeRatio should fall back to 10 atoms/byte on -1 or missing estimate
     * @dependencies
     * - axios
     * @scenario
     * - mock estimatefee returning {"6": -1} and {}
     * @expected
     * - returns fallback 10 atoms/byte in both cases
     */
    it('should fall back to 10 atoms/byte when estimator returns -1 or empty object', async () => {
      mockGet.mockResolvedValueOnce({ data: { '6': -1 } });
      mockGet.mockResolvedValueOnce({ data: {} });
      const client = new DecredClient('https://data.dcr.pw');

      expect(await client.getFeeRatio()).toEqual(10);
      expect(await client.getFeeRatio()).toEqual(10);
    });

    /**
     * @target DecredClient.getFeeRatio should propagate HTTP errors
     * @dependencies
     * - axios
     * @scenario
     * - mock estimatefee rejecting with HTTP 503 response
     * @expected
     * - rejects with descriptive error containing response payload
     */
    it('should propagate HTTP errors with response details', async () => {
      mockGet.mockRejectedValueOnce({
        response: { data: { error: 'service unavailable' } },
      });
      const client = new DecredClient('https://data.dcr.pw');

      await expect(client.getFeeRatio()).rejects.toThrow(
        /Failed to get fee ratio from Decred dcrdata: .*service unavailable/,
      );
    });

    it('should reject extreme estimatefee rates that exceed DECRED_MAX_FEE_RATE or overflow', async () => {
      mockGet.mockResolvedValueOnce({ data: { '6': 1e308 } });
      mockGet.mockResolvedValueOnce({ data: { '6': 5 } });
      const client = new DecredClient('https://data.dcr.pw');

      await expect(client.getFeeRatio()).rejects.toThrow(
        /exceeds maximum allowed/,
      );
      await expect(client.getFeeRatio()).rejects.toThrow(
        /exceeds maximum allowed/,
      );
    });
  });
});
