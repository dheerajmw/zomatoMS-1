const winston = require('winston');
const path = require('path');

// Create logs directory if it doesn't exist
const fs = require('fs');
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'zomato-ms-phase2' },
  transports: [
    // Write all logs with importance level of `error` or less to `error.log`
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error'
    }),
    
    // Write all logs to `combined.log`
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log')
    })
  ]
});

// Add console transport for development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Add file transport for restaurant-specific logs
logger.add(new winston.transports.File({
  filename: path.join(logsDir, 'restaurants.log'),
  level: 'info'
}));

// Add file transport for menu-specific logs
logger.add(new winston.transports.File({
  filename: path.join(logsDir, 'menus.log'),
  level: 'info'
}));

// Add file transport for search-specific logs
logger.add(new winston.transports.File({
  filename: path.join(logsDir, 'search.log'),
  level: 'info'
}));

module.exports = logger;
