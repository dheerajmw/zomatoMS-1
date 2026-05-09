const { body, query, validationResult } = require('express-validator');

/**
 * Handle validation errors
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => ({
      field: error.path,
      message: error.msg,
      value: error.value
    }));
    
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Invalid input data',
      details: errorMessages
    });
  }
  
  next();
};

/**
 * Validate payment intent creation data
 */
const validatePaymentIntent = [
  body('order_id')
    .notEmpty()
    .withMessage('Order ID is required')
    .isUUID()
    .withMessage('Invalid order ID format'),
  
  body('payment_method')
    .notEmpty()
    .withMessage('Payment method is required')
    .isIn(['stripe', 'paypal', 'razorpay', 'cod'])
    .withMessage('Payment method must be stripe, paypal, razorpay, or cod'),
  
  body('customer_email')
    .optional()
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  
  body('ip_address')
    .optional()
    .isIP()
    .withMessage('Invalid IP address format'),
  
  body('user_agent')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('User agent must not exceed 500 characters'),
  
  body('metadata')
    .optional()
    .isObject()
    .withMessage('Metadata must be an object'),
  
  handleValidationErrors
];

/**
 * Validate payment confirmation data
 */
const validatePaymentConfirmation = [
  body('payment_intent_id')
    .notEmpty()
    .withMessage('Payment intent ID is required')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('Payment intent ID must be between 1 and 255 characters'),
  
  body('payment_method')
    .optional()
    .isIn(['stripe', 'paypal', 'razorpay', 'cod'])
    .withMessage('Payment method must be stripe, paypal, razorpay, or cod'),
  
  // Stripe specific fields
  body('payment_method')
    .if(body('payment_method').equals('stripe'))
    .optional(),
  
  // PayPal specific fields
  body('payment_id')
    .if(body('payment_method').equals('paypal'))
    .notEmpty()
    .withMessage('PayPal payment ID is required for PayPal confirmation')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('PayPal payment ID must be between 1 and 255 characters'),
  
  body('payer_id')
    .if(body('payment_method').equals('paypal'))
    .notEmpty()
    .withMessage('PayPal payer ID is required for PayPal confirmation')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('PayPal payer ID must be between 1 and 255 characters'),
  
  // Razorpay specific fields
  body('razorpay_payment_id')
    .if(body('payment_method').equals('razorpay'))
    .notEmpty()
    .withMessage('Razorpay payment ID is required for Razorpay confirmation')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('Razorpay payment ID must be between 1 and 255 characters'),
  
  body('razorpay_order_id')
    .if(body('payment_method').equals('razorpay'))
    .notEmpty()
    .withMessage('Razorpay order ID is required for Razorpay confirmation')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('Razorpay order ID must be between 1 and 255 characters'),
  
  body('razorpay_signature')
    .if(body('payment_method').equals('razorpay'))
    .notEmpty()
    .withMessage('Razorpay signature is required for Razorpay confirmation')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('Razorpay signature must be between 1 and 255 characters'),
  
  handleValidationErrors
];

/**
 * Validate refund request data
 */
const validateRefund = [
  body('refund_amount')
    .notEmpty()
    .withMessage('Refund amount is required')
    .isFloat({ min: 0.01 })
    .withMessage('Refund amount must be greater than 0'),
  
  body('reason')
    .notEmpty()
    .withMessage('Refund reason is required')
    .isString()
    .isLength({ min: 5, max: 500 })
    .withMessage('Refund reason must be between 5 and 500 characters'),
  
  handleValidationErrors
];

/**
 * Validate payment search parameters
 */
const validatePaymentSearch = [
  query('customer_id')
    .optional()
    .isUUID()
    .withMessage('Invalid customer ID format'),
  
  query('order_id')
    .optional()
    .isUUID()
    .withMessage('Invalid order ID format'),
  
  query('status')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        const validStatuses = ['pending', 'processing', 'succeeded', 'failed', 'cancelled', 'refunded', 'partially_refunded'];
        const statuses = value.split(',');
        const invalidStatuses = statuses.filter(status => !validStatuses.includes(status.trim()));
        if (invalidStatuses.length > 0) {
          throw new Error(`Invalid status(es): ${invalidStatuses.join(', ')}`);
        }
      }
      return true;
    }),
  
  query('payment_method')
    .optional()
    .isIn(['stripe', 'paypal', 'razorpay', 'cod'])
    .withMessage('Payment method must be stripe, paypal, razorpay, or cod'),
  
  query('transaction_id')
    .optional()
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('Transaction ID must be between 1 and 255 characters'),
  
  query('date_from')
    .optional()
    .isISO8601()
    .withMessage('Date from must be a valid date'),
  
  query('date_to')
    .optional()
    .isISO8601()
    .withMessage('Date to must be a valid date'),
  
  query('min_amount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum amount must be a positive number'),
  
  query('max_amount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Maximum amount must be a positive number'),
  
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('sort_by')
    .optional()
    .isIn(['created_at', 'updated_at', 'amount', 'status'])
    .withMessage('Invalid sort field'),
  
  query('sort_order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),
  
  // Custom validation: min_amount should be less than or equal to max_amount
  query().custom((value, { req }) => {
    const minAmount = req.query.min_amount ? parseFloat(req.query.min_amount) : null;
    const maxAmount = req.query.max_amount ? parseFloat(req.query.max_amount) : null;
    
    if (minAmount && maxAmount && minAmount > maxAmount) {
      throw new Error('Minimum amount must be less than or equal to maximum amount');
    }
    
    return true;
  }),
  
  // Custom validation: date_from should be before date_to
  query().custom((value, { req }) => {
    const dateFrom = req.query.date_from ? new Date(req.query.date_from) : null;
    const dateTo = req.query.date_to ? new Date(req.query.date_to) : null;
    
    if (dateFrom && dateTo && dateFrom >= dateTo) {
      throw new Error('Date from must be before date to');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate payment ID parameter
 */
const validatePaymentId = [
  query('payment_id')
    .notEmpty()
    .withMessage('Payment ID is required')
    .isUUID()
    .withMessage('Invalid payment ID format'),
  
  handleValidationErrors
];

/**
 * Validate order ID parameter for payments
 */
const validateOrderId = [
  query('order_id')
    .notEmpty()
    .withMessage('Order ID is required')
    .isUUID()
    .withMessage('Invalid order ID format'),
  
  handleValidationErrors
];

/**
 * Validate gateway parameter for webhooks
 */
const validateGateway = [
  query('gateway')
    .notEmpty()
    .withMessage('Gateway is required')
    .isIn(['stripe', 'paypal', 'razorpay'])
    .withMessage('Gateway must be stripe, paypal, or razorpay'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validatePaymentIntent,
  validatePaymentConfirmation,
  validateRefund,
  validatePaymentSearch,
  validatePaymentId,
  validateOrderId,
  validateGateway,
};
