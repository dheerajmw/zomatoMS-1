const knex = require('knex');
const knexConfig = require('../../knexfile');
const logger = require('../utils/logger');

const environment = process.env.NODE_ENV || 'development';
const config = knexConfig[environment];

let db;

const connectDB = async () => {
  try {
    if (!db) {
      db = knex(config);
      
      // Test the connection
      await db.raw('SELECT 1');
      logger.info('Database connection established successfully');
    }
    return db;
  } catch (error) {
    logger.error('Database connection failed:', error);
    throw error;
  }
};

const getDB = () => {
  if (!db) {
    throw new Error('Database not connected. Call connectDB() first.');
  }
  return db;
};

const closeDB = async () => {
  if (db) {
    await db.destroy();
    db = null;
    logger.info('Database connection closed');
  }
};

module.exports = {
  connectDB,
  getDB,
  closeDB
};
