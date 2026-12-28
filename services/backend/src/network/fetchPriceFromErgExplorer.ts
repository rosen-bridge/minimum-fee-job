import axios from 'axios';

import { urls } from '../configs';
import { ErgExplorerTokenPrices } from '../types/ergExplorer';

const axiosErgExplorer = axios.create({
  baseURL: urls.ergExplorer,
  timeout: 8000,
});

/**
 * fetches the price of all tokens listed by ErgExplorer in a single request
 * @returns a map from token id to the price of one whole token in ERG
 */
export const fetchPricesFromErgExplorerInERG = async (): Promise<
  Map<string, number>
> => {
  const { items } = await axiosErgExplorer
    .get<ErgExplorerTokenPrices>('/tokens/getTokenPrices')
    .then((res) => res.data);

  return new Map(items.map((item) => [item.id, item.price_erg]));
};
