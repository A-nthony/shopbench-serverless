import { Sequelize } from 'sequelize';

let sequelize: Sequelize | null = null;

export function getDb(): Sequelize {
  if (sequelize) {
    return sequelize;
  }

  sequelize = new Sequelize(
    process.env.DB_NAME || 'shopbench',
    process.env.DB_USER || 'shopbench_admin',
    process.env.DB_PASSWORD || 'shopbench_local_pass',
    {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      dialect: 'postgres',
      logging: process.env.NODE_ENV === 'development' ? console.log : false,
      // RDS Proxy exige TLS (RequireTLS=true). En local Docker no hay SSL.
      // Se activa con DB_SSL=true; rejectUnauthorized=false porque el proxy
      // presenta el CA de Amazon RDS y no validamos la cadena en el experimento.
      ...(process.env.DB_SSL === 'true'
        ? { dialectOptions: { ssl: { require: true, rejectUnauthorized: false } } }
        : {}),
      pool: {
        min: parseInt(process.env.DB_POOL_MIN || '2', 10),
        max: parseInt(process.env.DB_POOL_MAX || '10', 10),
        acquire: 30000,
        idle: 10000,
      },
    }
  );

  return sequelize;
}
