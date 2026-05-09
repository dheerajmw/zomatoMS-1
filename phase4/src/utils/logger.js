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
    service: 'zomato-ms-phase4',
    version: '4.0.0'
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

    // Partner-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'partners.log'),
      level: 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Assignment-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'assignments.log'),
      level: 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Tracking-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'tracking.log'),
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
const partnerLogger = logger.child({ module: 'partners' });
const assignmentLogger = logger.child({ module: 'assignments' });
const trackingLogger = logger.child({ module: 'tracking' });
const websocketLogger = logger.child({ module: 'websockets' });

// Helper functions for structured logging
const logPartnerEvent = (event, partnerId, data = {}) => {
  partnerLogger.info(event, {
    partner_id: partnerId,
    ...data
  });
};

const logAssignmentEvent = (event, assignmentId, data = {}) => {
  assignmentLogger.info(event, {
    assignment_id: assignmentId,
    ...data
  });
};

const logTrackingEvent = (event, trackingId, data = {}) => {
  trackingLogger.info(event, {
    tracking_id: trackingId,
    ...data
  });
};

const logWebSocketEvent = (eventType, socketId, data = {}) => {
  websocketLogger.info(eventType, {
    socket_id: socketId,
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

// Location logging helper
const logLocationUpdate = (partnerId, location, data = {}) => {
  trackingLogger.info('Location update', {
    partner_id: partnerId,
    latitude: location.latitude,
    longitude: location.longitude,
    accuracy: location.accuracy,
    speed: location.speed,
    ...data
  });
};

// Route optimization logging helper
const logRouteOptimization = (assignmentId, result, data = {}) => {
  trackingLogger.info('Route optimization', {
    assignment_id: assignmentId,
    total_distance: result.total_distance_km,
    total_duration: result.total_duration_minutes,
    waypoints_count: result.optimized_waypoints?.length || 0,
    ...data
  });
};

// WebSocket connection logging helper
const logConnection = (eventType, socketId, clientType, data = {}) => {
  websocketLogger.info(`WebSocket ${eventType}`, {
    socket_id: socketId,
    client_type: clientType,
    ...data
  });
};

module.exports = {
  logger,
  partnerLogger,
  assignmentLogger,
  trackingLogger,
  websocketLogger,
  logPartnerEvent,
  logAssignmentEvent,
  logTrackingEvent,
  logWebSocketEvent,
  logError,
  logPerformance,
  logLocationUpdate,
  logRouteOptimization,
  logConnection
};
