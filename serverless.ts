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
  },
  functions: {},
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
