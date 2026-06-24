import type { AWS } from '@serverless/typescript';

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
    },
    vpc: (() => {
      const sgId = process.env.VPC_SECURITY_GROUP_ID;
      const subnets = process.env.VPC_SUBNET_IDS;
      if (sgId && subnets) {
        return { securityGroupIds: [sgId], subnetIds: subnets.split(',') };
      }
      return { securityGroupIds: [], subnetIds: [] };
    })(),
    iamRoleStatements: [
      {
        Effect: 'Allow',
        Action: ['secretsmanager:GetSecretValue'],
        Resource: [
          `arn:aws:secretsmanager:${process.env.AWS_REGION || 'us-east-1'}:${process.env.AWS_ACCOUNT_ID || '*'}:secret:shopbench/rds/*`,
        ],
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
  },
  layers: {
    common: {
      path: 'src/layer',
      compatibleRuntimes: ['nodejs20.x'],
      description: 'Dependencias compartidas: sequelize, pg, redis, bcrypt, jwt, joi, pdfkit, winston, csv-parser',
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

module.exports = serverlessConfiguration;
