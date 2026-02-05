import { Sequelize } from 'sequelize-typescript';
import { Umzug, SequelizeStorage } from 'umzug';
import { QueryInterface } from 'sequelize';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config();

// Define strict typing for migration files
interface MigrationModule {
  up: (
    queryInterface: QueryInterface,
    sequelize: typeof Sequelize,
  ) => Promise<void>;
  down: (
    queryInterface: QueryInterface,
    sequelize: typeof Sequelize,
  ) => Promise<void>;
  default?: MigrationModule;
}

const sequelize = new Sequelize({
  dialect: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  logging: console.log,
});

const umzug = new Umzug({
  migrations: {
    glob: path.join(__dirname, '[0-9]*.ts'),
    resolve: ({ name, path, context }) => {
      return {
        name,
        up: async () => {
          const migration = (await import(path!)) as MigrationModule;
          return (migration.default || migration).up(context, Sequelize);
        },
        down: async () => {
          const migration = (await import(path!)) as MigrationModule;
          return (migration.default || migration).down(context, Sequelize);
        },
      };
    },
  },
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize }),
  logger: console,
});

void (async () => {
  try {
    await umzug.up();
    console.log('Migrations executed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed', error);
    process.exit(1);
  }
})();
