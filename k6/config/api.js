// Endpoint de API Gateway del stack serverless (Fase 8). Se puede sobreescribir
// con la variable de entorno BASE_URL al ejecutar k6:
//   k6 run -e BASE_URL=https://xxxx.execute-api.us-east-1.amazonaws.com k6/scenarios/scenario-1-low.js
export const BASE_URL =
  __ENV.BASE_URL || 'https://evngncxjlk.execute-api.us-east-1.amazonaws.com';

// Lista de los 14 endpoints HTTP (para la medición de cold start y referencia).
export const ENDPOINTS = [
  { method: 'POST', path: '/auth/register', fn: 'auth-register' },
  { method: 'POST', path: '/auth/login', fn: 'auth-login' },
  { method: 'GET', path: '/auth/me', fn: 'auth-me' },
  { method: 'GET', path: '/products', fn: 'catalog-list' },
  { method: 'GET', path: '/products/{id}', fn: 'catalog-get' },
  { method: 'GET', path: '/products/search', fn: 'catalog-search' },
  { method: 'POST', path: '/products', fn: 'catalog-create' },
  { method: 'GET', path: '/products/bulk-presign', fn: 'catalog-bulk-presign' },
  { method: 'POST', path: '/products/bulk', fn: 'catalog-bulk' },
  { method: 'POST', path: '/orders', fn: 'orders-create' },
  { method: 'GET', path: '/orders/{id}', fn: 'orders-get' },
  { method: 'GET', path: '/orders/user/{userId}', fn: 'orders-list' },
  { method: 'POST', path: '/orders/invoice', fn: 'orders-invoice' },
  { method: 'GET', path: '/reports/sales', fn: 'reports-sales' },
  { method: 'GET', path: '/reports/top-products', fn: 'reports-top' },
];
