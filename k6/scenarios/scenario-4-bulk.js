import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config/api.js';
import { getAuthHeaders } from '../helpers/auth.js';
import { randomProductsCsv } from '../helpers/data-generator.js';

// Escenario 4 — carga masiva. A DIFERENCIA del monolito (multipart directo),
// serverless usa un flujo de 3 pasos:
//   1) GET  /products/bulk-presign        -> { uploadUrl, s3Key }
//   2) PUT  uploadUrl (CSV directo a S3, presigned, Content-Type text/csv)
//   3) POST /products/bulk { s3Key }      -> { inserted, total }  (HTTP 200)
export const options = {
  scenarios: {
    bulkUpload: {
      executor: 'shared-iterations',
      vus: 10,
      iterations: 100,
      maxDuration: '10m',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<5000'],
  },
};

export function setup() {
  const email = `k6-bulk-${Date.now()}@test.com`;
  const password = 'password123';

  const registerRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(registerRes, { 'register status 201': (r) => r.status === 201 });
  return { token: registerRes.json('token') };
}

export default function (data) {
  const headers = getAuthHeaders(data.token);
  const csvContent = randomProductsCsv(500);

  // 1) presign
  const presignRes = http.get(`${BASE_URL}/products/bulk-presign`, { headers });
  const presignOk = check(presignRes, {
    'presign status 200': (r) => r.status === 200,
    'presign has uploadUrl': (r) => !!r.json('uploadUrl'),
  });
  if (!presignOk) return;
  const { uploadUrl, s3Key } = presignRes.json();

  // 2) subida directa a S3 con la URL prefirmada (Content-Type debe coincidir
  //    con el de la firma: text/csv).
  const uploadRes = http.put(uploadUrl, csvContent, {
    headers: { 'Content-Type': 'text/csv' },
  });
  check(uploadRes, { 's3 upload status 200': (r) => r.status === 200 });

  // 3) procesar el CSV en la Lambda de bulk
  const bulkRes = http.post(
    `${BASE_URL}/products/bulk`,
    JSON.stringify({ s3Key }),
    { headers }
  );
  check(bulkRes, { 'bulk process status 200': (r) => r.status === 200 });
}
