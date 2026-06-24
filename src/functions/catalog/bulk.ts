import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getDb } from '../../lib/db';
import { requireAuth } from '../../lib/auth-guard';
import { ok, badRequest } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import Product from '../../lib/models/Product';

const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const BUCKET = `shopbench-csv-uploads-${process.env.STAGE || 'dev'}`;

async function bulk(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  requireAuth(event);

  const { s3Key } = JSON.parse(event.body || '{}');
  if (!s3Key) {
    return badRequest('s3Key es requerido');
  }

  await getDb();

  const response = await s3.send(new GetObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
  }));

  const body = await response.Body?.transformToString();
  if (!body) {
    return badRequest('No se pudo leer el archivo CSV de S3');
  }

  const lines = body.split('\n').filter(Boolean);
  const header = lines[0].split(',');
  const rows = lines.slice(1);

  const products: any[] = [];
  for (const row of rows) {
    const values = row.split(',');
    const product: any = {};
    header.forEach((h, i) => {
      product[h.trim()] = values[i]?.trim();
    });
    products.push({
      name: product.name,
      description: product.description || null,
      price: parseFloat(product.price),
      category: product.category,
      stock: parseInt(product.stock || '0', 10),
    });
  }

  const BATCH_SIZE = 100;
  let inserted = 0;
  for (let i = 0; i < products.length; i += BATCH_SIZE) {
    const batch = products.slice(i, i + BATCH_SIZE);
    await Product.bulkCreate(batch);
    inserted += batch.length;
  }

  return ok({ inserted, total: products.length });
}

export const handler = withErrorHandler(bulk);
