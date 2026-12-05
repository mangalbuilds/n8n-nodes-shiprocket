import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { shiprocketApiRequest, shiprocketApiRequestAllItems } from './GenericFunctions';

/**
 * Unofficial n8n community node for the Shiprocket shipping and logistics API.
 */
export class Shiprocket implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Shiprocket',
    name: 'shiprocket',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: 'Interact with the Shiprocket shipping API (unofficial community node)',
    defaults: {
      name: 'Shiprocket',
    },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [
      {
        name: 'shiprocketApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Courier', value: 'courier' },
          { name: 'Order', value: 'order' },
        ],
        default: 'order',
      },
      // Order Operations
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['order'] } },
        options: [
          { name: 'Create Adhoc Order', value: 'createAdhoc', action: 'Create an adhoc order' },
          { name: 'Get', value: 'get', action: 'Get an order' },
          { name: 'Get Many', value: 'getMany', action: 'Get many orders' },
        ],
        default: 'getMany',
      },
      // Courier Operations
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['courier'] } },
        options: [
          {
            name: 'Check Serviceability',
            value: 'checkServiceability',
            action: 'Check courier serviceability',
          },
          { name: 'Track by AWB', value: 'trackByAwb', action: 'Track shipment by AWB' },
        ],
        default: 'checkServiceability',
      },
      // Order: Get
      {
        displayName: 'Order ID',
        name: 'orderId',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['order'], operation: ['get'] } },
        description: 'Shiprocket Order ID',
      },
      // Order: Get Many
      {
        displayName: 'Return All',
        name: 'returnAll',
        type: 'boolean',
        default: false,
        displayOptions: { show: { resource: ['order'], operation: ['getMany'] } },
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 50 },
        default: 20,
        displayOptions: { show: { resource: ['order'], operation: ['getMany'], returnAll: [false] } },
      },
      // Order: Create Adhoc
      {
        displayName: 'Order Payload (JSON)',
        name: 'orderPayload',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: { show: { resource: ['order'], operation: ['createAdhoc'] } },
        description: 'JSON payload for /orders/create/adhoc per Shiprocket API docs',
      },
      // Courier: Check Serviceability
      {
        displayName: 'Pickup Postcode',
        name: 'pickupPostcode',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['courier'], operation: ['checkServiceability'] } },
      },
      {
        displayName: 'Delivery Postcode',
        name: 'deliveryPostcode',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['courier'], operation: ['checkServiceability'] } },
      },
      {
        displayName: 'Weight (kg)',
        name: 'weight',
        type: 'number',
        default: 0.5,
        displayOptions: { show: { resource: ['courier'], operation: ['checkServiceability'] } },
      },
      {
        displayName: 'Cash on Delivery (COD)',
        name: 'cod',
        type: 'boolean',
        default: false,
        displayOptions: { show: { resource: ['courier'], operation: ['checkServiceability'] } },
      },
      // Courier: Track by AWB
      {
        displayName: 'AWB Code',
        name: 'awbCode',
        type: 'string',
        required: true,
        default: '',
        displayOptions: { show: { resource: ['courier'], operation: ['trackByAwb'] } },
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter('resource', i) as string;
        const operation = this.getNodeParameter('operation', i) as string;
        let responseData: IDataObject | IDataObject[];

        if (resource === 'order' && operation === 'get') {
          const orderId = this.getNodeParameter('orderId', i) as string;
          const res = await shiprocketApiRequest.call(this, 'GET', `orders/show/${orderId}`);
          responseData = (res.data as IDataObject) ?? res;
        } else if (resource === 'order' && operation === 'getMany') {
          const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
          const limit = returnAll ? 50 : (this.getNodeParameter('limit', i, 20) as number);
          responseData = await shiprocketApiRequestAllItems.call(this, 'orders', {}, returnAll, limit);
        } else if (resource === 'order' && operation === 'createAdhoc') {
          const rawPayload = this.getNodeParameter('orderPayload', i) as string | IDataObject;
          const body = typeof rawPayload === 'string' ? (JSON.parse(rawPayload) as IDataObject) : rawPayload;
          responseData = await shiprocketApiRequest.call(this, 'POST', 'orders/create/adhoc', body);
        } else if (resource === 'courier' && operation === 'checkServiceability') {
          const pickupPostcode = this.getNodeParameter('pickupPostcode', i) as string;
          const deliveryPostcode = this.getNodeParameter('deliveryPostcode', i) as string;
          const weight = this.getNodeParameter('weight', i, 0.5) as number;
          const cod = this.getNodeParameter('cod', i, false) as boolean;
          responseData = await shiprocketApiRequest.call(this, 'GET', 'courier/serviceability/', {}, {
            pickup_postcode: pickupPostcode,
            delivery_postcode: deliveryPostcode,
            weight,
            cod: cod ? 1 : 0,
          });
        } else if (resource === 'courier' && operation === 'trackByAwb') {
          const awbCode = this.getNodeParameter('awbCode', i) as string;
          responseData = await shiprocketApiRequest.call(this, 'GET', `courier/track/awb/${awbCode}`);
        } else {
          throw new NodeOperationError(
            this.getNode(),
            `Unsupported operation "${resource}.${operation}"`,
            { itemIndex: i },
          );
        }

        const executionData = this.helpers.constructExecutionMetaData(
          this.helpers.returnJsonArray(responseData),
          { itemData: { item: i } },
        );
        returnData.push(...executionData);
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({
            json: { error: (error as Error).message },
            pairedItem: { item: i },
          });
          continue;
        }
        throw error;
      }
    }

    return [returnData];
  }
}
