import test from "node:test";
import assert from "node:assert/strict";
import { checkoutPlan } from "./tenant_checkout.ts";

test("checkout keeps the credential owner equal to the tenant", () => {
  const result = checkoutPlan({ tenantId: "shop-42", customerEmail: "buyer@example.com", orderId: "order-7", fulfillment: "pickup" });
  assert.deepEqual(result, { orderId: "order-7", fulfillment: "pickup", credentialOwner: "shop-42" });
});
