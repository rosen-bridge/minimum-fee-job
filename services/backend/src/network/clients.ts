import axios from 'axios';
import {
  BlockHeaders,
  ErgoBox,
  ErgoStateContext,
  PreHeader,
} from 'ergo-lib-wasm-nodejs';
import { JsonRpcProvider } from 'ethers';

import { DefaultLogger } from '@rosen-bridge/abstract-logger';
import { ElectrumXSocket } from '@rosen-bridge/firo-scanner';
import JsonBigInt from '@rosen-bridge/json-bigint';
import cardanoKoiosClientFactory from '@rosen-clients/cardano-koios';
import ergoExplorerClientFactory from '@rosen-clients/ergo-explorer';

import { auth, minimumFeeConfigs, urls } from '../configs';
import { EvmJsonRpcFeeHistoryResponse } from '../types';
import { DecredClient } from './decredClient';
import { HandshakeRpcClient } from './handshakeRpcClient';

const logger = DefaultLogger.getInstance().child(import.meta.url);

const explorerClient = ergoExplorerClientFactory(urls.ergoExplorer);
const koiosClient = cardanoKoiosClientFactory(urls.cardanoKoios, auth.koios);
const esploraClient = axios.create({
  baseURL: urls.bitcoinEsplora,
});
const dogeBlockcypherClient = axios.create({
  baseURL: urls.dogeBlockcypher,
});
const ethereumRpcClient = new JsonRpcProvider(urls.ethereumRpc);
const binanceRpcClient = new JsonRpcProvider(urls.binanceRpc);
export const firoClient = new ElectrumXSocket(
  urls.firoElectrumX.host,
  urls.firoElectrumX.port,
  urls.firoElectrumX.reconnectDelay,
  undefined,
  logger.child('electrumXSocket'),
);

const handshakeClient = new HandshakeRpcClient(
  urls.handshakeRpc,
  logger.child('handshakeRpcClient'),
);

const decredClient = new DecredClient(
  urls.decredDcrdata,
  logger.child('decredClient'),
);

export const getErgoHeight = async (): Promise<number> =>
  Number((await explorerClient.v1.getApiV1Networkstate()).height);

export const getCardanoHeight = async (): Promise<number> =>
  Number((await koiosClient.tip())[0].block_no!);

export const getBitcoinHeight = async (): Promise<number> =>
  Number((await esploraClient.get<number>(`/api/blocks/tip/height`)).data);

export const getDogeHeight = async (): Promise<number> =>
  Number((await dogeBlockcypherClient.get(`v1/doge/main`)).data.height);

export const getEthereumHeight = async (): Promise<number> =>
  await ethereumRpcClient.getBlockNumber();

export const getBinanceHeight = async (): Promise<number> =>
  await binanceRpcClient.getBlockNumber();

export const getFiroHeight = async (): Promise<number> => {
  const result = await firoClient.sendRequest<{ hex: string; height: number }>(
    'blockchain.headers.subscribe',
    [],
  );
  return result.height;
};

export const getHandshakeHeight = async (): Promise<number> =>
  await handshakeClient.getHeight();

export const getDecredHeight = async (): Promise<number> =>
  await decredClient.getHeight();

export const getAddressBoxes = async (
  address: string,
): Promise<Array<ErgoBox>> => {
  const explorerBoxes =
    await explorerClient.v1.getApiV1BoxesUnspentByaddressP1(address);
  const result = explorerBoxes.items?.map((box) =>
    ErgoBox.from_json(JsonBigInt.stringify(box)),
  );
  if (!result) return [];
  return result;
};

export const getMinimumFeeConfigBox = async (
  tokenId: string,
): Promise<ErgoBox | undefined> => {
  const boxes = (
    await explorerClient.v1.getApiV1BoxesUnspentBytokenidP1(
      minimumFeeConfigs.minimumFeeNFT,
    )
  ).items;
  if (!boxes)
    throw Error(
      `found no box for minimum-fee NFT ${minimumFeeConfigs.minimumFeeNFT}`,
    );
  const targetBoxes = boxes
    .map((box) => {
      const ergoBox = ErgoBox.from_json(JsonBigInt.stringify(box));
      if (
        ((ergoBox.tokens().len() === 1 && tokenId === 'erg') ||
          (ergoBox.tokens().len() === 2 &&
            tokenId === ergoBox.tokens().get(1).id().to_str())) &&
        ergoBox.tokens().get(0).amount().as_i64().to_str() == '1'
      )
        return ergoBox;
      else return undefined;
    })
    .filter((val) => val !== undefined);
  if (targetBoxes.length === 0) return undefined;
  return targetBoxes[0];
};

export const getStateContext = async (): Promise<ErgoStateContext> => {
  const { items: lastBlocks } = await explorerClient.v1.getApiV1BlocksHeaders({
    offset: 0,
    limit: 10,
  });

  const lastBlocksStrings = lastBlocks!.map((header) =>
    JsonBigInt.stringify(header),
  );
  const lastBlocksHeaders = BlockHeaders.from_json(lastBlocksStrings);
  const lastBlockPreHeader = PreHeader.from_block_header(
    lastBlocksHeaders.get(0),
  );

  const stateContext = new ErgoStateContext(
    lastBlockPreHeader,
    lastBlocksHeaders,
  );

  return stateContext;
};

export const getBitcoinFeeRatio = async (): Promise<Record<string, number>> => {
  return (await esploraClient.get<Record<string, number>>(`/api/fee-estimates`))
    .data;
};

export const getDogeFeeRatio = async (): Promise<number> => {
  const response = await dogeBlockcypherClient.get(`v1/doge/main`);
  return response.data.medium_fee_per_kb / 1000;
};

export const getFiroFeeRatio = async (): Promise<number> => {
  const feeRate = await firoClient.sendRequest<number>(
    'blockchain.estimatefee',
    [6],
  );
  if (feeRate <= 0) {
    logger.warn(
      `ElectrumX estimatefee returned ${feeRate}, ` +
        `using fallback 10 sat/byte`,
    );
    return 10;
  }
  const feeSatoshis = Math.ceil(feeRate * 100000000);
  const feePerByte = Math.ceil(feeSatoshis / 1000);
  return feePerByte;
};

export const getHandshakeFeeRatio = async (): Promise<number> =>
  await handshakeClient.getFeeRatio();

export const getDecredFeeRatio = async (): Promise<number> =>
  await decredClient.getFeeRatio();

export const getEthereumFeeHistory =
  async (): Promise<EvmJsonRpcFeeHistoryResponse> => {
    return ethereumRpcClient.send('eth_feeHistory', [
      minimumFeeConfigs.ethereumAvgGasPricePeriod,
      'latest',
      [0, 100],
    ]);
  };
