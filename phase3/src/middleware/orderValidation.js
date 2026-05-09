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
 * Validate order creation data
 */
const validateOrderCreation = [
  body('restaurant_id')
    .notEmpty()
    .withMessage('Restaurant ID is required')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  body('order_type')
    .notEmpty()
    .withMessage('Order type is required')
    .isIn(['delivery', 'pickup', 'dine_in'])
    .withMessage('Order type must be delivery, pickup, or dine_in'),
  
  body('delivery_address_line_1')
    .if(body('order_type').equals('delivery'))
    .notEmpty()
    .withMessage('Delivery address line 1 is required for delivery orders')
    .isString()
    .isLength({ min: 5, max: 255 })
    .withMessage('Delivery address line 1 must be between 5 and 255 characters'),
  
  body('delivery_city')
    .if(body('order_type').equals('delivery'))
    .notEmpty()
    .withMessage('Delivery city is required for delivery orders')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Delivery city must be between 2 and 100 characters'),
  
  body('delivery_state')
    .if(body('order_type').equals('delivery'))
    .notEmpty()
    .withMessage('Delivery state is required for delivery orders')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Delivery state must be between 2 and 100 characters'),
  
  body('delivery_postal_code')
    .if(body('order_type').equals('delivery'))
    .notEmpty()
    .withMessage('Delivery postal code is required for delivery orders')
    .isString()
    .matches(/^[a-zA-Z0-9\s\-]+$/)
    .withMessage('Invalid postal code format')
    .isLength({ min: 3, max: 20 })
    .withMessage('Delivery postal code must be between 3 and 20 characters'),
  
  body('delivery_latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Delivery latitude must be between -90 and 90'),
  
  body('delivery_longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Delivery longitude must be between -180 and 180'),
  
  body('delivery_instructions')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Delivery instructions must not exceed 500 characters'),
  
  body('contact_phone')
    .optional()
    .isString()
    .matches(/^[\d\s\-\+\(\)]+$/)
    .withMessage('Invalid phone format')
    .isLength({ min: 10, max: 20 })
    .withMessage('Contact phone must be between 10 and 20 characters'),
  
  body('scheduled_delivery_time')
    .optional()
    .isISO8601()
    .withMessage('Scheduled delivery time must be a valid date'),
  
  body('payment_method')
    .optional()
    .isIn(['stripe', 'paypal', 'razorpay', 'cod'])
    .withMessage('Payment method must be stripe, paypal, razorpay, or cod'),
  
  body('customer_notes')
    .optional()
    .isString()
    .isLength({ max: 1000 })
    .withMessage('Customer notes must not exceed 1000 characters'),
  
  body('items')
    .isArray({ min: 1 })
    .withMessage('Order must contain at least one item'),
  
  body('items.*.menu_item_id')
    .notEmpty()
    .withMessage('Menu item ID is required')
    .isUUID()
    .withMessage('Invalid menu item ID format'),
  
  body('items.*.name')
    .notEmpty()
    .withMessage('Item name is required')
    .isString()
    .isLength({ min: 1, max: 255 })
    .withMessage('Item name must be between 1 and 255 characters'),
  
  body('items.*.description')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Item description must not exceed 2000 characters'),
  
  body('items.*.image_url')
    .optional()
    .isURL()
    .withMessage('Invalid image URL format'),
  
  body('items.*.price')
    .notEmpty()
    .withMessage('Item price is required')
    .isFloat({ min: 0.01 })
    .withMessage('Item price must be greater than 0'),
  
  body('items.*.quantity')
    .notEmpty()
    .withMessage('Item quantity is required')
    .isInt({ min: 1 })
    .withMessage('Item quantity must be at least 1'),
  
  body('items.*.category_name')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('Category name must not exceed 100 characters'),
  
  body('items.*.customizations')
    .optional()
    .isArray()
    .withMessage('Customizations must be an array'),
  
  body('items.*.modifications')
    .optional()
    .isArray()
    .withMessage('Modifications must be an array'),
  
  body('items.*.special_instructions')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Special instructions must not exceed 500 characters'),
  
  // Custom validation: if latitude and longitude are provided, both must be present
  body().custom((value, { req }) => {
    const hasLat = req.body.delivery_latitude !== undefined;
    const hasLng = req.body.delivery_longitude !== undefined;
    
    if ((hasLat && !hasLng) || (!hasLat && hasLng)) {
      throw new Error('Both latitude and longitude must be provided for location');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate order update data
 */
const validateOrderUpdate = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered'])
    .withMessage('Invalid status transition'),
  
  body('notes')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Notes must not exceed 500 characters'),
  
  handleValidationErrors
];

/**
 * Validate order cancellation data
 */
const validateOrderCancellation = [
  body('reason')
    .notEmpty()
    .withMessage('Cancellation reason is required')
    .isString()
    .isLength({ min: 5, max: 500 })
    .withMessage('Cancellation reason must be between 5 and 500 characters'),
  
  body('refund_amount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Refund amount must be a positive number'),
  
  handleValidationErrors
];

/**
 * Validate order search parameters
 */
const validateOrderSearch = [
  query('customer_id')
    .optional()
    .isUUID()
    .withMessage('Invalid customer ID format'),
  
  query('restaurant_id')
    .optional()
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  query('status')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        const validStatuses = ['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'];
        const statuses = value.split(',');
        const invalidStatuses = statuses.filter(status => !validStatuses.includes(status.trim()));
        if (invalidStatuses.length > 0) {
          throw new Error(`Invalid status(es): ${invalidStatuses.join(', ')}`);
        }
      }
      return true;
    }),
  
  query('order_number')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Order number must be between 1 and 50 characters'),
  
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
    .isIn(['created_at', 'updated_at', 'total_amount', 'status', 'scheduled_delivery_time'])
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
 * Validate order item update data
 */
const validateOrderItemUpdate = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['confirmed', 'preparing', 'ready', 'cancelled'])
    .withMessage('Invalid item status'),
  
  body('notes')
    .optional()
    .isString()
    .isLength({ max: 500 })
    .withMessage('Notes must not exceed 500 characters'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateOrderCreation,
  validateOrderUpdate,
  validateOrderCancellation,
  validateOrderSearch,
  validateOrderItemUpdate,
};
