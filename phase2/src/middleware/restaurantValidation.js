const { body, param, query, validationResult } = require('express-validator');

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
 * Validate restaurant registration data
 */
const validateRestaurantRegistration = [
  body('name')
    .notEmpty()
    .withMessage('Restaurant name is required')
    .isString()
    .isLength({ min: 2, max: 255 })
    .withMessage('Restaurant name must be between 2 and 255 characters'),
  
  body('description')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
  
  body('cuisine_type')
    .notEmpty()
    .withMessage('Cuisine type is required')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type must be between 2 and 100 characters'),
  
  body('phone')
    .optional()
    .isString()
    .matches(/^[\d\s\-\+\(\)]+$/)
    .withMessage('Invalid phone format')
    .isLength({ min: 10, max: 20 })
    .withMessage('Phone number must be between 10 and 20 characters'),
  
  body('email')
    .optional()
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  
  body('address_line_1')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage('Address line 1 must not exceed 255 characters'),
  
  body('address_line_2')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage('Address line 2 must not exceed 255 characters'),
  
  body('city')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('City must be between 2 and 100 characters'),
  
  body('state')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('State must be between 2 and 100 characters'),
  
  body('postal_code')
    .optional()
    .isString()
    .matches(/^[a-zA-Z0-9\s\-]+$/)
    .withMessage('Invalid postal code format')
    .isLength({ max: 20 })
    .withMessage('Postal code must not exceed 20 characters'),
  
  body('country')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Country must be between 2 and 100 characters'),
  
  body('latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  
  body('longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  
  body('operating_hours')
    .optional()
    .isObject()
    .withMessage('Operating hours must be an object'),
  
  body('delivery_radius')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Delivery radius must be between 0 and 100 km'),
  
  body('min_order_amount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum order amount must be a positive number'),
  
  body('delivery_charge')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Delivery charge must be a positive number'),
  
  body('is_delivery_available')
    .optional()
    .isBoolean()
    .withMessage('Delivery availability must be a boolean'),
  
  body('license_number')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('License number must not exceed 100 characters'),
  
  body('tax_id')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('Tax ID must not exceed 100 characters'),
  
  body('website')
    .optional()
    .isURL()
    .withMessage('Invalid website URL'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('tags.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each tag must be between 1 and 50 characters'),
  
  // Custom validation: if latitude and longitude are provided, both must be present
  body().custom((value, { req }) => {
    const hasLat = req.body.latitude !== undefined;
    const hasLng = req.body.longitude !== undefined;
    
    if ((hasLat && !hasLng) || (!hasLat && hasLng)) {
      throw new Error('Both latitude and longitude must be provided together');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate restaurant update data
 */
const validateRestaurantUpdate = [
  body('name')
    .optional()
    .isString()
    .isLength({ min: 2, max: 255 })
    .withMessage('Restaurant name must be between 2 and 255 characters'),
  
  body('description')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
  
  body('cuisine_type')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type must be between 2 and 100 characters'),
  
  body('phone')
    .optional()
    .isString()
    .matches(/^[\d\s\-\+\(\)]+$/)
    .withMessage('Invalid phone format')
    .isLength({ min: 10, max: 20 })
    .withMessage('Phone number must be between 10 and 20 characters'),
  
  body('email')
    .optional()
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  
  body('address_line_1')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage('Address line 1 must not exceed 255 characters'),
  
  body('address_line_2')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage('Address line 2 must not exceed 255 characters'),
  
  body('city')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('City must be between 2 and 100 characters'),
  
  body('state')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('State must be between 2 and 100 characters'),
  
  body('postal_code')
    .optional()
    .isString()
    .matches(/^[a-zA-Z0-9\s\-]+$/)
    .withMessage('Invalid postal code format')
    .isLength({ max: 20 })
    .withMessage('Postal code must not exceed 20 characters'),
  
  body('country')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Country must be between 2 and 100 characters'),
  
  body('latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  
  body('longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  
  body('operating_hours')
    .optional()
    .isObject()
    .withMessage('Operating hours must be an object'),
  
  body('delivery_radius')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Delivery radius must be between 0 and 100 km'),
  
  body('min_order_amount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum order amount must be a positive number'),
  
  body('delivery_charge')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Delivery charge must be a positive number'),
  
  body('is_delivery_available')
    .optional()
    .isBoolean()
    .withMessage('Delivery availability must be a boolean'),
  
  body('website')
    .optional()
    .isURL()
    .withMessage('Invalid website URL'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('tags.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each tag must be between 1 and 50 characters'),
  
  handleValidationErrors
];

/**
 * Validate restaurant search parameters
 */
const validateRestaurantSearch = [
  query('query')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  
  query('cuisine_type')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type filter must be between 2 and 100 characters'),
  
  query('city')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('City filter must be between 2 and 100 characters'),
  
  query('state')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('State filter must be between 2 and 100 characters'),
  
  query('min_rating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('Minimum rating must be between 1 and 5'),
  
  query('max_rating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('Maximum rating must be between 1 and 5'),
  
  query('is_delivery_available')
    .optional()
    .isBoolean()
    .withMessage('Delivery availability filter must be a boolean'),
  
  query('latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  
  query('longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  
  query('radius')
    .optional()
    .isFloat({ min: 0.1, max: 100 })
    .withMessage('Search radius must be between 0.1 and 100 km'),
  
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
    .isIn(['name', 'rating', 'review_count', 'created_at', 'updated_at'])
    .withMessage('Sort field must be one of: name, rating, review_count, created_at, updated_at'),
  
  query('sort_order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be either asc or desc'),
  
  // Custom validation: if latitude and longitude are provided, radius must also be provided
  query().custom((value, { req }) => {
    const hasLat = req.query.latitude !== undefined;
    const hasLng = req.query.longitude !== undefined;
    const hasRadius = req.query.radius !== undefined;
    
    if ((hasLat || hasLng) && !hasRadius) {
      throw new Error('Radius is required when location coordinates are provided');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate restaurant verification
 */
const validateRestaurantVerification = [
  body('status')
    .notEmpty()
    .withMessage('Verification status is required')
    .isIn(['approved', 'rejected'])
    .withMessage('Status must be either approved or rejected'),
  
  handleValidationErrors
];

/**
 * Validate restaurant ID parameter
 */
const validateRestaurantId = [
  param('restaurantId')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  handleValidationErrors
];

/**
 * Validate restaurant slug parameter
 */
const validateRestaurantSlug = [
  param('slug')
    .isString()
    .matches(/^[a-z0-9\-]+$/)
    .withMessage('Invalid slug format')
    .isLength({ min: 1, max: 255 })
    .withMessage('Slug must be between 1 and 255 characters'),
  
  handleValidationErrors
];

/**
 * Validate cuisine type parameter
 */
const validateCuisineType = [
  param('cuisineType')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type must be between 2 and 100 characters'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateRestaurantRegistration,
  validateRestaurantUpdate,
  validateRestaurantSearch,
  validateRestaurantVerification,
  validateRestaurantId,
  validateRestaurantSlug,
  validateCuisineType,
};
