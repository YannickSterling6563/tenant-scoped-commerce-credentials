import { z } from "zod";
import { InfraiClient } from "./infrai_client.ts";

export const checkoutRequest = z.object({
  tenantId: z.string().min(1),
  customerEmail: z.string().email(),
  orderId: z.string().min(1),
  fulfillment: z.enum(["ship", "pickup"])
});

export type CheckoutRequest = z.infer<typeof checkoutRequest>;
export type TenantCredential = { tenantId: string; userId: string; keyId: string; plaintextKey: string };

export async function issueTenantCredential(input: CheckoutRequest, client: InfraiClient): Promise<TenantCredential> {
  const request = checkoutRequest.parse(input);
  const user = await client.createUser({
    email: request.customerEmail,
    name: `tenant-${request.tenantId}`,
    metadata: { tenant_id: request.tenantId },
    idempotency_key: `user-${request.tenantId}`
  });
  const key = await client.createKey({
    name: `checkout-${request.tenantId}`,
    scopes: ["checkout", "fulfillment", "receipts", "customer_order_updates"],
    idempotency_key: `key-${request.tenantId}`
  });
  return { tenantId: request.tenantId, userId: user.user_id, keyId: key.key_id, plaintextKey: key.key_secret };
}

export function checkoutPlan(input: CheckoutRequest): { orderId: string; fulfillment: string; credentialOwner: string } {
  const request = checkoutRequest.parse(input);
  return { orderId: request.orderId, fulfillment: request.fulfillment, credentialOwner: request.tenantId };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("INFRAI_API_KEY is required");
  const plan = checkoutPlan({ tenantId: "tenant-demo", customerEmail: "buyer@example.com", orderId: "order-100", fulfillment: "ship" });
  console.log(plan);
  console.log("Set INFRAI_API_KEY to issue the tenant user and scoped key.");
}
