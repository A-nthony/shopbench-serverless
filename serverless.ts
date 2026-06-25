import type { AWS } from '@serverless/typescript';

// Lambda Insights extension (us-east-1, x86_64). Ver doc AWS "Lambda-Insights-extension-versionsx86-64".
const LAMBDA_INSIGHTS_LAYER =
  'arn:aws:lambda:us-east-1:580247275435:layer:LambdaInsightsExtension:64';

const serverlessConfiguration: AWS = {
  service: 'shopbench-serverless',
  frameworkVersion: '3',
  plugins: ['serverless-esbuild', 'serverless-offline', 'serverless-prune-plugin'],
  provider: {
    name: 'aws',
    runtime: 'nodejs20.x',
    region: 'us-east-1',
    stage: '${opt:stage, "dev"}',
    httpApi: {
      payload: '2.0',
      cors: true,
    },
    environment: {
      NODE_ENV: '${env:NODE_ENV, "development"}',
      DB_HOST: '${env:DB_HOST, "localhost"}',
      DB_PORT: '${env:DB_PORT, "5432"}',
      DB_NAME: '${env:DB_NAME, "shopbench"}',
      DB_USER: '${env:DB_USER, "shopbench_admin"}',
      DB_PASSWORD: '${env:DB_PASSWORD, "shopbench_local_pass"}',
      REDIS_HOST: '${env:REDIS_HOST, "localhost"}',
      REDIS_PORT: '${env:REDIS_PORT, "6379"}',
      JWT_SECRET: '${env:JWT_SECRET, "shopbench_serverless_jwt_secret_dev_2026"}',
      BCRYPT_ROUNDS: '${env:BCRYPT_ROUNDS, "10"}',
      REDIS_TTL_PRODUCTS: '${env:REDIS_TTL_PRODUCTS, "300"}',
      REDIS_TTL_REPORTS: '${env:REDIS_TTL_REPORTS, "600"}',
      DB_SSL: '${env:DB_SSL, "false"}',
      STAGE: '${sls:stage}',
    },
    vpc: (() => {
      const sgId = process.env.VPC_SECURITY_GROUP_ID;
      const subnets = process.env.VPC_SUBNET_IDS;
      if (sgId && subnets) {
        return { securityGroupIds: [sgId], subnetIds: subnets.split(',') };
      }
      return { securityGroupIds: [], subnetIds: [] };
    })(),
    iam: {
      role: {
        managedPolicies: [
          // Permite a la extensión de Lambda Insights publicar métricas (EMF) a CloudWatch Logs.
          'arn:aws:iam::aws:policy/CloudWatchLambdaInsightsExecutionRolePolicy',
        ],
        statements: [
          {
            Effect: 'Allow',
            Action: ['secretsmanager:GetSecretValue'],
            Resource: [
              `arn:aws:secretsmanager:${process.env.AWS_REGION || 'us-east-1'}:${process.env.AWS_ACCOUNT_ID || '*'}:secret:shopbench/rds/*`,
            ],
          },
          {
            Effect: 'Allow',
            Action: ['s3:PutObject', 's3:GetObject'],
            Resource: ['arn:aws:s3:::shopbench-csv-uploads-${sls:stage}/*'],
          },
          {
            Effect: 'Allow',
            Action: [
              'logs:CreateLogGroup',
              'logs:CreateLogStream',
              'logs:PutLogEvents',
            ],
            Resource: [
              `arn:aws:logs:${process.env.AWS_REGION || 'us-east-1'}:${process.env.AWS_ACCOUNT_ID || '*'}:log-group:/aws/lambda/*:*`,
            ],
          },
          {
            Effect: 'Allow',
            Action: ['xray:PutTraceSegments', 'xray:PutTelemetryRecords'],
            Resource: ['*'],
          },
        ],
      },
    },
    tracing: {
      lambda: true,
      apiGateway: true,
    },
  },
  functions: {
    'auth-register': {
      handler: 'src/functions/auth/register.handler',
      memorySize: 512,
      timeout: 10,
      events: [
        {
          httpApi: {
            method: 'POST',
            path: '/auth/register',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'auth-login': {
      handler: 'src/functions/auth/login.handler',
      memorySize: 512,
      timeout: 10,
      events: [
        {
          httpApi: {
            method: 'POST',
            path: '/auth/login',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'auth-me': {
      handler: 'src/functions/auth/me.handler',
      memorySize: 256,
      timeout: 5,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/auth/me',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'catalog-list': {
      handler: 'src/functions/catalog/list.handler',
      memorySize: 256,
      timeout: 5,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/products',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'catalog-get': {
      handler: 'src/functions/catalog/get.handler',
      memorySize: 256,
      timeout: 5,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/products/{id}',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'catalog-search': {
      handler: 'src/functions/catalog/search.handler',
      memorySize: 512,
      timeout: 10,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/products/search',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'catalog-create': {
      handler: 'src/functions/catalog/create.handler',
      memorySize: 512,
      timeout: 10,
      events: [
        {
          httpApi: {
            method: 'POST',
            path: '/products',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'catalog-bulk-presign': {
      handler: 'src/functions/catalog/bulk-presign.handler',
      memorySize: 256,
      timeout: 10,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/products/bulk-presign',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'catalog-bulk': {
      handler: 'src/functions/catalog/bulk.handler',
      memorySize: 1024,
      timeout: 60,
      events: [
        {
          httpApi: {
            method: 'POST',
            path: '/products/bulk',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'orders-create': {
      handler: 'src/functions/orders/create.handler',
      memorySize: 1024,
      timeout: 30,
      events: [
        {
          httpApi: {
            method: 'POST',
            path: '/orders',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'orders-get': {
      handler: 'src/functions/orders/get.handler',
      memorySize: 256,
      timeout: 5,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/orders/{id}',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'orders-list': {
      handler: 'src/functions/orders/list.handler',
      memorySize: 512,
      timeout: 10,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/orders/user/{userId}',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'orders-invoice': {
      handler: 'src/functions/orders/invoice.handler',
      memorySize: 1024,
      timeout: 30,
      events: [
        {
          httpApi: {
            method: 'POST',
            path: '/orders/invoice',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'reports-sales': {
      handler: 'src/functions/reports/sales.handler',
      memorySize: 1024,
      timeout: 30,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/reports/sales',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
    'reports-top': {
      handler: 'src/functions/reports/top.handler',
      memorySize: 1024,
      timeout: 30,
      events: [
        {
          httpApi: {
            method: 'GET',
            path: '/reports/top-products',
          },
        },
      ],
      layers: [{ Ref: 'CommonLambdaLayer' }],
    },
  },
  layers: {
    common: {
      path: 'src/layer',
      compatibleRuntimes: ['nodejs20.x'],
      description: 'Dependencias compartidas: sequelize, pg, redis, bcrypt, jwt, joi, pdfkit, winston, csv-parser',
    },
  },
  resources: {
    Resources: {
      CsvUploadsBucket: {
        Type: 'AWS::S3::Bucket',
        Properties: {
          BucketName: 'shopbench-csv-uploads-${sls:stage}',
          LifecycleConfiguration: {
            Rules: [
              { Id: 'expire-uploads', Status: 'Enabled', ExpirationInDays: 1 },
            ],
          },
        },
      },
      // Interface endpoint para que la extensión de Lambda Insights publique a CloudWatch
      // Logs sin salir de la VPC (las Lambdas están en subnets sin NAT). Más barato que un
      // NAT Gateway ($0.01/h por AZ vs $0.045/h) y el tráfico no abandona la red de AWS.
      // Solo se crea cuando VPC_ID está definido (deploy a AWS); en local/offline se omite.
      ...(process.env.VPC_ID
        ? {
            CloudWatchLogsEndpointSG: {
              Type: 'AWS::EC2::SecurityGroup',
              Properties: {
                GroupDescription:
                  'HTTPS desde las Lambdas hacia el VPC endpoint de CloudWatch Logs',
                VpcId: process.env.VPC_ID,
                SecurityGroupIngress: [
                  {
                    IpProtocol: 'tcp',
                    FromPort: 443,
                    ToPort: 443,
                    SourceSecurityGroupId: process.env.VPC_SECURITY_GROUP_ID,
                  },
                ],
              },
            },
            CloudWatchLogsEndpoint: {
              Type: 'AWS::EC2::VPCEndpoint',
              Properties: {
                ServiceName: 'com.amazonaws.us-east-1.logs',
                VpcId: process.env.VPC_ID,
                VpcEndpointType: 'Interface',
                PrivateDnsEnabled: true,
                SubnetIds: (process.env.VPC_SUBNET_IDS || '').split(','),
                SecurityGroupIds: [{ Ref: 'CloudWatchLogsEndpointSG' }],
              },
            },
          }
        : {}),
    },
  },
  package: { individually: true },
  custom: {
    esbuild: {
      bundle: true,
      minify: false,
      sourcemap: true,
      target: 'node20',
      define: { 'require.resolve': undefined },
      platform: 'node',
      concurrency: 10,
      external: ['sequelize', 'pg', 'redis', 'bcrypt', 'jsonwebtoken', 'joi', 'pdfkit', 'winston', 'csv-parser'],
    },
    prune: {
      automatic: true,
      number: 3,
    },
  },
};

// Añade la extensión de Lambda Insights a cada función sin repetir el ARN 14 veces.
for (const fn of Object.values(serverlessConfiguration.functions ?? {})) {
  const f = fn as { layers?: unknown[] };
  f.layers = [...(f.layers ?? []), LAMBDA_INSIGHTS_LAYER];
}

module.exports = serverlessConfiguration;
