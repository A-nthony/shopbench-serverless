import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { BASE_URL } from '../config/api.js';
import { getAuthHeaders } from '../helpers/auth.js';

// Escenario 2 — carga media. Mismo perfil de stages que el monolito.
export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '5m', target: 100 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<200'],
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
  const userId = registerData.user.id;

  const productsRes = http.get(`${BASE_URL}/products?limit=100`, {
    headers: { 'Content-Type': 'application/json' },
  });
  const ids = [];
  const products = productsRes.json();
  if (products && products.products) {
    for (const p of products.products) ids.push(p.id);
  }

  return { token, ids, userId };
}

export default function (data) {
  const { token, ids, userId } = data;
  const headers = getAuthHeaders(token);

  group('GET /products', function () {
    const res = http.get(`${BASE_URL}/products`, { headers });
    check(res, { 'products status 200': (r) => r.status === 200 });
  });

  group('GET /products/:id', function () {
    const id = ids[Math.floor(Math.random() * ids.length)];
    const res = http.get(`${BASE_URL}/products/${id}`, { headers });
    check(res, { 'product detail status 200': (r) => r.status === 200 });
  });

  group('GET /orders/user/:userId', function () {
    const res = http.get(`${BASE_URL}/orders/user/${userId}`, { headers });
    check(res, { 'orders by user status 200': (r) => r.status === 200 });
  });

  sleep(1);
}
