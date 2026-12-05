import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { Shiprocket } from '../nodes/Shiprocket/Shiprocket.node';
import { ShiprocketApi } from '../credentials/ShiprocketApi.credentials';

function createMockExecuteFunctions(
  params: Record<string, unknown>,
  httpMock: jest.Mock,
): IExecuteFunctions {
  return {
    getInputData: () => [{ json: {} }],
    getNode: () => ({ name: 'Shiprocket', type: 'n8n-nodes-shiprocket.shiprocket' } as never),
    getNodeParameter: (name: string, _index: number, fallback?: unknown) =>
      name in params ? params[name] : fallback,
    getCredentials: async () => ({ email: 'api@example.com', password: 'secret' }),
    continueOnFail: () => false,
    helpers: {
      httpRequest: httpMock,
      returnJsonArray: (data: IDataObject | IDataObject[]) =>
        (Array.isArray(data) ? data : [data]).map((json) => ({ json })),
      constructExecutionMetaData: (items: Array<{ json: IDataObject }>) => items,
    },
  } as unknown as IExecuteFunctions;
}

describe('n8n-nodes-shiprocket', () => {
  it('defines Shiprocket node metadata and credentials', () => {
    const node = new Shiprocket();
    expect(node.description.name).toBe('shiprocket');
    expect(node.description.credentials?.[0].name).toBe('shiprocketApi');

    const creds = new ShiprocketApi();
    expect(creds.name).toBe('shiprocketApi');
    expect(creds.test.request.url).toBe('/auth/login');
  });

  it('authenticates and executes courier.checkServiceability', async () => {
    const httpMock = jest
      .fn()
      .mockResolvedValueOnce({ token: 'mock-jwt-token' })
      .mockResolvedValueOnce({ status: 200, data: { available_courier_companies: [{ id: 1 }] } });

    const ctx = createMockExecuteFunctions(
      {
        resource: 'courier',
        operation: 'checkServiceability',
        pickupPostcode: '110001',
        deliveryPostcode: '400001',
        weight: 0.5,
        cod: false,
      },
      httpMock,
    );

    const node = new Shiprocket();
    const [output] = await node.execute.call(ctx);

    expect(httpMock).toHaveBeenCalledTimes(2);
    expect(httpMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        method: 'GET',
        url: 'https://apiv2.shiprocket.in/v1/external/courier/serviceability/',
        headers: { Authorization: 'Bearer mock-jwt-token' },
      }),
    );
    expect(output[0].json.status).toBe(200);
  });

  it('executes order.getMany with pagination', async () => {
    const httpMock = jest
      .fn()
      .mockResolvedValueOnce({ token: 'mock-jwt' })
      .mockResolvedValueOnce({
        data: [{ id: 101 }],
        meta: { pagination: { current_page: 1, total_pages: 2 } },
      })
      .mockResolvedValueOnce({ token: 'mock-jwt' })
      .mockResolvedValueOnce({
        data: [{ id: 102 }],
        meta: { pagination: { current_page: 2, total_pages: 2 } },
      });

    const ctx = createMockExecuteFunctions(
      { resource: 'order', operation: 'getMany', returnAll: true },
      httpMock,
    );

    const node = new Shiprocket();
    const [output] = await node.execute.call(ctx);

    expect(output).toHaveLength(2);
    expect(output.map((item) => item.json.id)).toEqual([101, 102]);
  });

  it('executes courier.trackByAwb', async () => {
    const httpMock = jest
      .fn()
      .mockResolvedValueOnce({ token: 'mock-jwt' })
      .mockResolvedValueOnce({ tracking_data: { track_status: 1, awb: 'AWB123' } });

    const ctx = createMockExecuteFunctions(
      { resource: 'courier', operation: 'trackByAwb', awbCode: 'AWB123' },
      httpMock,
    );

    const node = new Shiprocket();
    const [output] = await node.execute.call(ctx);

    expect((output[0].json.tracking_data as IDataObject).awb).toBe('AWB123');
  });
});
