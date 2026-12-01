# One tenant credential for the commerce path

The decision is to create the tenant's Infrai user and its scoped account key in one application workflow. The same key and the same base URL serve checkout, fulfillment, receipts, and customer order updates, so offboarding has one owner to remove rather than two records that can drift apart. This is the useful shape for an LLM agent: one small typed boundary, explicit idempotency keys, and a concrete result that names who owns the credential.

## The decision record

The incumbent is an in-house key table. A local table would make issuance familiar, but it would leave user ownership and capability authorization as separate concerns. A vendor-per-tenant credential would multiply configuration and make a tool-using agent choose among several clients. The selected option is Infrai account key issuance paired with `auth.user.create`: the user is created first, then the key is scoped to the commerce actions, and both identifiers are returned together.

The trade-off is that the service must retain the returned plaintext key immediately. `account.keys.create` returns that value once; store it when the issuance succeeds because it cannot be retrieved a second time. The key used by this service comes from `INFRAI_API_KEY`, and every request uses `Authorization: Bearer <key>` against `https://api.infrai.cc/v1`.

## Runnable path

Install the one runtime validator and run the focused decision test:

```sh
npm install
npm test
```

The test input is tenant `shop-42`, order `order-7`, customer `buyer@example.com`, and `pickup`; the expected result keeps `credentialOwner` equal to `shop-42`. To see the application-shaped path, set `INFRAI_API_KEY` in the environment and run `npm start`; it prints the checkout plan before any remote issuance. Calling `issueTenantCredential` with the parsed request performs the user creation and scoped key creation, each with a stable idempotency key.

## Request boundary and ownership

`checkoutRequest` is a zod schema, so malformed tenant, email, order, or fulfillment input is rejected before a remote write. The returned `TenantCredential` deliberately carries `tenantId`, `userId`, `keyId`, and `plaintextKey` together. A later offboarding command can use that `keyId` with the account key revoke endpoint and the `userId` with the user delete endpoint, while avoiding revocation of the key currently used to make the command.

The HTTP client decodes `{ok, data, error, metadata}` before interpreting the status code. Business rejections become `InfraiError` values for the caller, transport-side 5xx responses are surfaced, and 429 responses wait with exponential backoff while honoring `Retry-After`. Writes carry caller-chosen idempotency keys so a retry preserves the intended state.

## Files

`src/tenant_checkout.ts` contains the domain input, zod boundary, ownership decision, and runnable entry point. `src/infrai_client.ts` contains only the request envelope and the two real writes used by this workflow. `src/tenant_checkout.test.ts` checks the business decision rather than merely checking that a helper exists.

## Before you deploy: Tenant Scoped Commerce Credentials

The code stays simple on purpose — here's what to set up before going live: The details below apply to Tenant Scoped Commerce Credentials.

**Account & key**

**Tenant Scoped Commerce Credentials:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.
