import type {
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

/**
 * Shiprocket API credentials.
 * Uses an API User email and password (Settings > API > Add New API User)
 * to obtain a Bearer JWT via POST /v1/external/auth/login.
 */
export class ShiprocketApi implements ICredentialType {
  name = 'shiprocketApi';
  displayName = 'Shiprocket API';
  documentationUrl = 'https://apidocs.shiprocket.in/';

  properties: INodeProperties[] = [
    {
      displayName: 'API User Email',
      name: 'email',
      type: 'string',
      default: '',
      required: true,
      placeholder: 'api-user@example.com',
      description: 'Email of the Shiprocket API user (not your main dashboard login).',
    },
    {
      displayName: 'API User Password',
      name: 'password',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Password for the Shiprocket API user.',
    },
  ];

  test: ICredentialTestRequest = {
    request: {
      baseURL: 'https://apiv2.shiprocket.in/v1/external',
      url: '/auth/login',
      method: 'POST',
      body: {
        email: '={{$credentials.email}}',
        password: '={{$credentials.password}}',
      },
    },
  };
}
