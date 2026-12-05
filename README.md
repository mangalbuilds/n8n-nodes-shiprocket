# n8n-nodes-shiprocket

Unofficial open-source **n8n** community node for the [Shiprocket](https://apidocs.shiprocket.in/) shipping and logistics API.

## Implemented Operations

- **Order:**
  - `Create Adhoc Order` (`POST /v1/external/orders/create/adhoc`)
  - `Get` (`GET /v1/external/orders/show/{id}`)
  - `Get Many` (`GET /v1/external/orders` with `page` / `per_page` pagination)
- **Courier:**
  - `Check Serviceability` (`GET /v1/external/courier/serviceability/`)
  - `Track by AWB` (`GET /v1/external/courier/track/awb/{awb}`)

## Authentication

Create an **API User** in your Shiprocket panel (**Settings → API → Add New API User**) and configure the **Shiprocket API** credential in n8n with that API user's email and password.

## Testing & Verification

- **Unit tests (mocked):** Run `npm test` — all operations and pagination are verified against mocked Shiprocket API responses.
- **Live API testing:** Not yet performed (requires a live Shiprocket API user account).

## Example Workflow

See [`examples/check-serviceability-workflow.json`](./examples/check-serviceability-workflow.json).

## License

[MIT](./LICENSE)
