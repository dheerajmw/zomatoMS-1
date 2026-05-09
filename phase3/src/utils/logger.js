const winston = require('winston');
const path = require('path');

// Create logs directory if it doesn't exist
const logDir = path.join(__dirname, '../../logs');

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: {
    service: 'zomato-ms-phase3',
    version: '3.0.0'
  },
  transports: [
    // Error log file
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Combined log file
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Order-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'orders.log'),
      level: 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Payment-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'payments.log'),
      level: 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  ]
});

// Add console transport for development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple(),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let log = `${timestamp} [${level}]: ${message}`;
        if (Object.keys(meta).length > 0) {
          log += ` ${JSON.stringify(meta)}`;
        }
        return log;
      })
    )
  }));
}

// Create specialized loggers
const orderLogger = logger.child({ module: 'orders' });
const paymentLogger = logger.child({ module: 'payments' });
const webhookLogger = logger.child({ module: 'webhooks' });

// Helper functions for structured logging
const logOrderEvent = (event, orderId, data = {}) => {
  orderLogger.info(event, {
    order_id: orderId,
    ...data
  });
};

const logPaymentEvent = (event, paymentId, data = {}) => {
  paymentLogger.info(event, {
    payment_id: paymentId,
    ...data
  });
};

const logWebhookEvent = (gateway, eventType, data = {}) => {
  webhookLogger.info(eventType, {
    gateway,
    ...data
  });
};

// Error logging helper
const logError = (error, context = {}) => {
  logger.error(error.message || error, {
    stack: error.stack,
    ...context
  });
};

// Performance logging helper
const logPerformance = (operation, duration, data = {}) => {
  logger.info(`Performance: ${operation}`, {
    operation,
    duration,
    ...data
  });
};

module.exports = {
  logger,
  orderLogger,
  paymentLogger,
  webhookLogger,
  logOrderEvent,
  logPaymentEvent,
  logWebhookEvent,
  logError,
  logPerformance
};
