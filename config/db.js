const { CosmosClient } = require('@azure/cosmos');
const dotenv = require('dotenv');

dotenv.config();

// Azure Cosmos DB configuration
const config = {
  endpoint: process.env.COSMOS_DB_ENDPOINT,
  key: process.env.COSMOS_DB_KEY,
  databaseId: process.env.COSMOS_DB_DATABASE_NAME || 'yatra-data',
  containerIds: {
    users: 'Users',          // partition: /email, unique: /email
    groups: 'Groups',        // partition: /groupId
    trips: 'Trips',          // partition: /userId
    panicAlerts: 'PanicAlerts' // partition: /userId
  }
};

let client;
let database;
let containers = {};

async function connectDB() {
  try {
  console.log('Initializing Cosmos client...');
    client = new CosmosClient({ endpoint: config.endpoint, key: config.key });

    // create database if not exists
    const { database: db } = await client.databases.createIfNotExists({ id: config.databaseId });
    database = db;

    // create or get containers with recommended partition keys and unique keys
    // Users container
    const { container: usersContainer } = await database.containers.createIfNotExists({
      id: config.containerIds.users,
      partitionKey: { paths: ['/email'] },
      uniqueKeyPolicy: { uniqueKeys: [{ paths: ['/email'] }] }
    });

    // Groups container
    const { container: groupsContainer } = await database.containers.createIfNotExists({
      id: config.containerIds.groups,
      partitionKey: { paths: ['/groupId'] }
    });

    // Trips container
    const { container: tripsContainer } = await database.containers.createIfNotExists({
      id: config.containerIds.trips,
      partitionKey: { paths: ['/userId'] }
    });

    // PanicAlerts container
    const { container: panicAlertsContainer } = await database.containers.createIfNotExists({
      id: config.containerIds.panicAlerts,
      partitionKey: { paths: ['/userId'] }
    });

    containers.users = usersContainer;
    containers.groups = groupsContainer;
    containers.trips = tripsContainer;
    containers.panicAlerts = panicAlertsContainer;

  console.log('Azure Cosmos DB connected and containers ensured');
    console.log('Database:', config.databaseId);
  } catch (error) {
    console.error('Cosmos DB connection error:', error);
    process.exit(1);
  }
}

module.exports = {
  connectDB,
  getClient: () => client,
  getDatabase: () => database,
  getContainers: () => containers,
  config
};
