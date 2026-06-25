import http from 'k6/http';
import { check } from 'k6';

// Adaptado del monolito: solo cambian las rutas (serverless usa rutas planas
// sin el prefijo /api/v1). El contrato de request/response es el mismo.

export function register(baseUrl, email, password) {
  const res = http.post(
    `${baseUrl}/auth/register`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'register status 201': (r) => r.status === 201 });
  return res.json(); // { user: { id, ... }, token }
}

export function login(baseUrl, email, password) {
  const res = http.post(
    `${baseUrl}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, {
    'login status 200': (r) => r.status === 200,
    'login has token': (r) => !!r.json('token'),
  });
  return res.json('token');
}

export function getAuthHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}
