const logger = require('../utils/logger');
const crypto = require('crypto');

/**
 * Audit logging middleware for security events
 */
const auditLogger = (req, res, next) => {
  // Store original res.json method
  const originalJson = res.json;
  
  // Override res.json to log responses
  res.json = function(data) {
    // Log audit information
    logAuditEvent(req, res, data);
    
    // Call original json method
    return originalJson.call(this, data);
  };

  next();
};

/**
 * Log audit event
 */
const logAuditEvent = (req, res, responseData) => {
  const auditData = {
    timestamp: new Date().toISOString(),
    requestId: req.id || crypto.randomUUID(),
    method: req.method,
    url: req.originalUrl,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    userId: req.user?.user_id || null,
    userRole: req.user?.role || null,
    statusCode: res.statusCode,
    responseTime: Date.now() - req.startTime,
    requestSize: req.headers['content-length'] || 0,
    responseSize: res.get('Content-Length') || 0,
  };

  // Add sensitive operation flags
  const sensitiveOperations = [
    'auth/login',
    'auth/register',
    'auth/change-password',
    'auth/reset-password',
    'auth/logout',
    'users/',
  ];

  const isSensitiveOperation = sensitiveOperations.some(op => 
    req.originalUrl.includes(op)
  );

  if (isSensitiveOperation) {
    auditData.isSensitive = true;
    
    // Log additional context for sensitive operations
    if (req.body) {
      auditData.requestBody = sanitizeRequestBody(req.body);
    }
    
    if (responseData) {
      auditData.responseData = sanitizeResponseBody(responseData);
    }
  }

  // Log security events separately
  if (res.statusCode >= 400) {
    logger.warn('Security Event Detected', {
      ...auditData,
      eventType: 'security_incident',
      severity: res.statusCode >= 500 ? 'high' : 'medium',
    });
  } else if (isSensitiveOperation) {
    logger.info('Sensitive Operation', {
      ...auditData,
      eventType: 'sensitive_operation',
      severity: 'low',
    });
  } else {
    logger.debug('API Request', {
      ...auditData,
      eventType: 'api_request',
    });
  }
};

/**
 * Sanitize request body for logging (remove sensitive data)
 */
const sanitizeRequestBody = (body) => {
  if (!body || typeof body !== 'object') {
    return body;
  }

  const sensitiveFields = [
    'password',
    'password_hash',
    'current_password',
    'new_password',
    'confirm_password',
    'token',
    'secret',
    'key',
    'authorization',
    'auth',
  ];

  const sanitized = { ...body };

  Object.keys(sanitized).forEach(key => {
    if (sensitiveFields.some(field => 
      key.toLowerCase().includes(field.toLowerCase())
    )) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeRequestBody(sanitized[key]);
    }
  });

  return sanitized;
};

/**
 * Sanitize response body for logging (remove sensitive data)
 */
const sanitizeResponseBody = (data) => {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const sensitiveFields = [
    'password_hash',
    'access_token',
    'refresh_token',
    'token',
    'secret',
    'key',
  ];

  const sanitized = { ...data };

  Object.keys(sanitized).forEach(key => {
    if (sensitiveFields.some(field => 
      key.toLowerCase().includes(field.toLowerCase())
    )) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeResponseBody(sanitized[key]);
    }
  });

  return sanitized;
};

/**
 * Add request start time
 */
const addRequestStartTime = (req, res, next) => {
  req.startTime = Date.now();
  next();
};

/**
 * Log failed authentication attempts
 */
const logAuthFailure = (req, email, reason) => {
  logger.warn('Authentication Failure', {
    timestamp: new Date().toISOString(),
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    email: email || 'unknown',
    reason,
    url: req.originalUrl,
    method: req.method,
    requestId: req.id || crypto.randomUUID(),
  });
};

/**
 * Log successful authentication
 */
const logAuthSuccess = (req, user) => {
  logger.info('Authentication Success', {
    timestamp: new Date().toISOString(),
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    userId: user.user_id,
    userEmail: user.email,
    userRole: user.role,
    url: req.originalUrl,
    method: req.method,
    requestId: req.id || crypto.randomUUID(),
  });
};

/**
 * Log user actions
 */
const logUserAction = (req, action, details = {}) => {
  logger.info('User Action', {
    timestamp: new Date().toISOString(),
    userId: req.user?.user_id,
    userEmail: req.user?.email,
    userRole: req.user?.role,
    action,
    details,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    requestId: req.id || crypto.randomUUID(),
  });
};

/**
 * Log data access events
 */
const logDataAccess = (req, resource, action, details = {}) => {
  logger.info('Data Access', {
    timestamp: new Date().toISOString(),
    userId: req.user?.user_id,
    userEmail: req.user?.email,
    userRole: req.user?.role,
    resource,
    action, // read, write, delete
    details,
    ip: req.ip || req.connection.remoteAddress,
    requestId: req.id || crypto.randomUUID(),
  });
};

/**
 * Log security violations
 */
const logSecurityViolation = (req, violation, details = {}) => {
  logger.error('Security Violation', {
    timestamp: new Date().toISOString(),
    violation,
    details,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    userId: req.user?.user_id,
    url: req.originalUrl,
    method: req.method,
    requestId: req.id || crypto.randomUUID(),
    severity: 'high',
  });
};

module.exports = {
  auditLogger,
  addRequestStartTime,
  logAuthFailure,
  logAuthSuccess,
  logUserAction,
  logDataAccess,
  logSecurityViolation,
  sanitizeRequestBody,
  sanitizeResponseBody,
};
