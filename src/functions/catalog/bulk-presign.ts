import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireAuth } from '../../lib/auth-guard';
import { ok } from '../../lib/response';
import { withErrorHandler } from '../../lib/error-handler';
import { randomUUID } from 'crypto';

const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
const BUCKET = `shopbench-csv-uploads-${process.env.STAGE || 'dev'}`;

async function presign(_event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  requireAuth(_event);

  const s3Key = `uploads/${randomUUID()}.csv`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    ContentType: 'text/csv',
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

  return ok({ uploadUrl, s3Key });
}

export const handler = withErrorHandler(presign);
