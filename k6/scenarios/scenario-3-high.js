import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL } from '../config/api.js';
import { getAuthHeaders } from '../helpers/auth.js';

// Escenario 3 — carga alta con creación de pedidos + facturas.
// Mismo perfil de stages que el monolito.
export const options = {
  stages: [
    { duration: '2m', target: 200 },
    { duration: '5m', target: 200 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<500'],
  },
};

export function setup() {
  const email = `k6-user-${Date.now()}@test.com`;
  const password = 'password123';

  const registerRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(registerRes, { 'register status 201': (r) => r.status === 201 });
  const registerData = registerRes.json();
  const token = registerData.token;

  const productsRes = http.get(`${BASE_URL}/products?limit=100`, {
    headers: { 'Content-Type': 'application/json' },
  });
  const ids = [];
  const products = productsRes.json();
  if (products && products.products) {
    for (const p of products.products) ids.push(p.id);
  }

  return { token, ids };
}

export default function (data) {
  const { token, ids } = data;
  const headers = getAuthHeaders(token);

  // Pedido con 2-3 ítems distintos. Esquema serverless: product_id (snake_case).
  const itemCount = Math.floor(Math.random() * 2) + 2;
  const items = [];
  const usedIds = new Set();
  for (let i = 0; i < itemCount; i++) {
    let productId;
    do {
      productId = ids[Math.floor(Math.random() * ids.length)];
    } while (usedIds.has(productId));
    usedIds.add(productId);
    items.push({ product_id: productId, quantity: Math.floor(Math.random() * 3) + 1 });
  }

  const orderRes = http.post(`${BASE_URL}/orders`, JSON.stringify({ items }), { headers });
  check(orderRes, { 'order created status 201': (r) => r.status === 201 });

  let orderId;
  if (orderRes.status === 201) {
    const orderData = orderRes.json();
    orderId = orderData.order ? orderData.order.id : orderData.id;
  }

  if (orderId) {
    const invoiceRes = http.post(
      `${BASE_URL}/orders/invoice`,
      JSON.stringify({ orderId }),
      { headers }
    );
    check(invoiceRes, { 'invoice generated status 200': (r) => r.status === 200 });
  }

  sleep(3);
}
