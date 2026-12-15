External integration notes verified 2026-12-15:

- CourtneyTech documentation: https://courtneytech.xyz/documentation
  - GET /api/v2/transactions?limit=50&offset=0 with X-API-Key and X-API-Secret.
  - Transaction fields include status (completed|pending|cancelled|failed), phone, amountKes, mpesaReceipt, accountReference, resultCode, resultDesc, checkoutRequestId, createdAt, updatedAt.
  - Failed/cancelled callbacks include resultCode and resultDesc; examples include cancelled 1032, insufficient balance 1, wrong PIN 17, timeout 1037, system busy 1001.
- Paystack official transaction API: https://paystack.com/docs/api/transaction/
  - Transaction list and verify endpoints use the secret-key Authorization header.
  - Paystack transaction responses expose status, amount, reference, customer details, gateway_response, and failure/status data.
