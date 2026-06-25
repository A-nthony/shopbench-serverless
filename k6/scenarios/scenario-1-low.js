import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL } from '../config/api.js';
import { getAuthHeaders } from '../helpers/auth.js';

// Escenario 1 — carga baja. Mismo perfil de stages que el monolito.
export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '2m', target: 10 },
    { duration: '15s', target: 0 },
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

  // El catálogo está poblado (Fase 9). list devuelve { products, pagination };
  // limit máximo = 100.
  const productsRes = http.get(`${BASE_URL}/products?limit=100`, {
    headers: { 'Content-Type': 'application/json' },
  });
  const ids = [];
  const products = productsRes.json();
  if (products && products.products) {
    for (const p of products.products) ids.push(p.id);
  }
  if (ids.length === 0) {
    for (let i = 1; i <= 100; i++) ids.push(i);
  }

  return { token, ids };
}

export default function (data) {
  const headers = getAuthHeaders(data.token);
  const id = data.ids[Math.floor(Math.random() * data.ids.length)];

  const responses = http.batch([
    ['GET', `${BASE_URL}/products`, null, { headers }],
    ['GET', `${BASE_URL}/products/${id}`, null, { headers }],
    ['GET', `${BASE_URL}/auth/me`, null, { headers }],
  ]);

  check(responses[0], { 'products status 200': (r) => r.status === 200 });
  check(responses[1], { 'product detail status 200': (r) => r.status === 200 });
  check(responses[2], { 'auth/me status 200': (r) => r.status === 200 });

  sleep(1);
}
