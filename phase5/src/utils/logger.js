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
    service: 'zomato-ms-phase5',
    version: '5.0.0'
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

    // Analytics-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'analytics.log'),
      level: 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Reports-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'reports.log'),
      level: 'info',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    }),

    // Notifications-specific log file
    new winston.transports.File({
      filename: path.join(logDir, 'notifications.log'),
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
const analyticsLogger = logger.child({ module: 'analytics' });
const reportsLogger = logger.child({ module: 'reports' });
const notificationsLogger = logger.child({ module: 'notifications' });

// Helper functions for structured logging
const logAnalyticsEvent = (event, data = {}) => {
  analyticsLogger.info(event, data);
};

const logReportEvent = (event, reportId, data = {}) => {
  reportsLogger.info(event, { report_id: reportId, ...data });
};

const logNotificationEvent = (event, notificationId, data = {}) => {
  notificationsLogger.info(event, { notification_id: notificationId, ...data });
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

// Analytics logging helper
const logAnalyticsQuery = (query, duration, resultCount) => {
  analyticsLogger.info('Analytics query executed', {
    query_type: query.type,
    duration,
    result_count: resultCount
  });
};

// Report generation logging helper
const logReportGeneration = (reportId, generationDuration, recordCount) => {
  reportsLogger.info('Report generated', {
    report_id: reportId,
    generation_duration: generationDuration,
    record_count: recordCount
  });
};

// Notification delivery logging helper
const logNotificationDelivery = (notificationId, channels, results) => {
  notificationsLogger.info('Notification delivery completed', {
    notification_id: notificationId,
    channels,
    results
  });
};

// Batch processing logging helper
const logBatchProcessing = (operation, batchSize, duration, successCount, failureCount) => {
  logger.info('Batch processing completed', {
    operation,
    batch_size: batchSize,
    duration,
    success_count: successCount,
    failure_count: failureCount
  });
};

// Data quality logging helper
const logDataQuality = (entity, qualityScore, issues = []) => {
  logger.info('Data quality check', {
    entity,
    quality_score: qualityScore,
    issues_count: issues.length,
    issues
  });
};

// System health logging helper
const logSystemHealth = (component, status, metrics = {}) => {
  logger.info('System health check', {
    component,
    status,
    metrics,
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  logger,
  analyticsLogger,
  reportsLogger,
  notificationsLogger,
  logAnalyticsEvent,
  logReportEvent,
  logNotificationEvent,
  logError,
  logPerformance,
  logAnalyticsQuery,
  logReportGeneration,
  logNotificationDelivery,
  logBatchProcessing,
  logDataQuality,
  logSystemHealth
};
