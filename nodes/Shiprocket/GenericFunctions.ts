import type {
  IDataObject,
  IExecuteFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

const SHIPROCKET_BASE_URL = 'https://apiv2.shiprocket.in/v1/external';

/**
 * Authenticate with Shiprocket and return a short-lived Bearer JWT.
 * Never logs credentials.
 */
async function getShiprocketToken(this: IExecuteFunctions): Promise<string> {
  const credentials = await this.getCredentials('shiprocketApi');
  const options: IHttpRequestOptions = {
    method: 'POST',
    url: `${SHIPROCKET_BASE_URL}/auth/login`,
    body: {
      email: credentials.email,
      password: credentials.password,
    },
    json: true,
  };

  try {
    const response = (await this.helpers.httpRequest(options)) as { token?: string };
    if (!response?.token) {
      throw new NodeApiError(this.getNode(), response as JsonObject, {
        message: 'Shiprocket authentication failed: no token returned',
      });
    }
    return response.token;
  } catch (error) {
    if (error instanceof NodeApiError) throw error;
    throw new NodeApiError(this.getNode(), error as JsonObject);
  }
}

/**
 * Execute an authenticated request against the Shiprocket External API.
 */
export async function shiprocketApiRequest(
  this: IExecuteFunctions,
  method: IHttpRequestMethods,
  endpoint: string,
  body: IDataObject = {},
  qs: IDataObject = {},
): Promise<IDataObject> {
  const token = await getShiprocketToken.call(this);

  const options: IHttpRequestOptions = {
    method,
    url: `${SHIPROCKET_BASE_URL}/${endpoint}`,
    headers: {
      Authorization: `Bearer ${token}`,
    },
    qs,
    json: true,
  };

  if (method !== 'GET' && Object.keys(body).length > 0) {
    options.body = body;
  }

  try {
    return (await this.helpers.httpRequest(options)) as IDataObject;
  } catch (error) {
    throw new NodeApiError(this.getNode(), error as JsonObject);
  }
}

/**
 * Fetch paginated items from Shiprocket list endpoints using page & per_page.
 */
export async function shiprocketApiRequestAllItems(
  this: IExecuteFunctions,
  endpoint: string,
  qs: IDataObject = {},
  returnAll = false,
  limit = 20,
): Promise<IDataObject[]> {
  const results: IDataObject[] = [];
  let page = 1;
  const perPage = returnAll ? 50 : Math.min(limit, 50);

  let hasMore = true;

  while (hasMore) {
    const response = await shiprocketApiRequest.call(this, 'GET', endpoint, {}, {
      ...qs,
      page,
      per_page: perPage,
    });

    const items = Array.isArray(response.data) ? (response.data as IDataObject[]) : [];
    results.push(...items);

    if (!returnAll && results.length >= limit) {
      return results.slice(0, limit);
    }

    const meta = response.meta as { pagination?: { current_page?: number; total_pages?: number } } | undefined;
    const currentPage = meta?.pagination?.current_page ?? page;
    const totalPages = meta?.pagination?.total_pages ?? page;

    if (items.length === 0 || currentPage >= totalPages) {
      hasMore = false;
    }
    page += 1;
  }

  return results;
}
