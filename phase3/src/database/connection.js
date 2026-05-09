const knex = require('knex');
const knexConfig = require('../../knexfile');
const logger = require('../utils/logger');

class DatabaseConnection {
  constructor() {
    this.connection = null;
    this.isConnected = false;
  }

  /**
   * Connect to the database
   * @returns {Promise<Object>} Knex connection instance
   */
  async connect() {
    try {
      if (this.isConnected && this.connection) {
        return this.connection;
      }

      const environment = process.env.NODE_ENV || 'development';
      const config = knexConfig[environment];

      if (!config) {
        throw new Error(`Database configuration for '${environment}' not found`);
      }

      this.connection = knex(config);
      
      // Test the connection
      await this.connection.raw('SELECT 1');
      
      this.isConnected = true;
      logger.info('Database connected successfully', { environment });
      
      return this.connection;
    } catch (error) {
      logger.error('Database connection failed:', error);
      throw error;
    }
  }

  /**
   * Get the database connection
   * @returns {Object} Knex connection instance
   */
  getConnection() {
    if (!this.isConnected || !this.connection) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.connection;
  }

  /**
   * Close the database connection
   * @returns {Promise<void>}
   */
  async close() {
    try {
      if (this.connection && this.isConnected) {
        await this.connection.destroy();
        this.isConnected = false;
        this.connection = null;
        logger.info('Database connection closed');
      }
    } catch (error) {
      logger.error('Error closing database connection:', error);
      throw error;
    }
  }

  /**
   * Check if database is connected
   * @returns {boolean}
   */
  isConnectedToDb() {
    return this.isConnected;
  }

  /**
   * Run database health check
   * @returns {Promise<Object>} Health check result
   */
  async healthCheck() {
    try {
      const start = Date.now();
      await this.connection.raw('SELECT 1');
      const responseTime = Date.now() - start;

      return {
        status: 'healthy',
        responseTime,
        connected: this.isConnected
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        connected: false
      };
    }
  }
}

// Create singleton instance
const dbConnection = new DatabaseConnection();

// Export convenience functions
const connectDB = () => dbConnection.connect();
const getDB = () => dbConnection.getConnection();
const closeDB = () => dbConnection.close();
const isDBConnected = () => dbConnection.isConnectedToDb();
const dbHealthCheck = () => dbConnection.healthCheck();

module.exports = {
  DatabaseConnection,
  connectDB,
  getDB,
  closeDB,
  isDBConnected,
  dbHealthCheck
};
