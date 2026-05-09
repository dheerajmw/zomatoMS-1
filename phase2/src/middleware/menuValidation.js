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
 * Validate menu category creation data
 */
const validateCategoryCreation = [
  body('restaurant_id')
    .notEmpty()
    .withMessage('Restaurant ID is required')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  body('name')
    .notEmpty()
    .withMessage('Category name is required')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Category name must be between 2 and 100 characters'),
  
  body('description')
    .optional()
    .isString()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
  
  body('image_url')
    .optional()
    .isURL()
    .withMessage('Invalid image URL format'),
  
  body('display_order')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Display order must be a non-negative integer'),
  
  body('is_featured')
    .optional()
    .isBoolean()
    .withMessage('Featured status must be a boolean'),
  
  handleValidationErrors
];

/**
 * Validate menu category update data
 */
const validateCategoryUpdate = [
  body('name')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Category name must be between 2 and 100 characters'),
  
  body('description')
    .optional()
    .isString()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
  
  body('image_url')
    .optional()
    .isURL()
    .withMessage('Invalid image URL format'),
  
  body('display_order')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Display order must be a non-negative integer'),
  
  body('is_featured')
    .optional()
    .isBoolean()
    .withMessage('Featured status must be a boolean'),
  
  handleValidationErrors
];

/**
 * Validate menu item creation data
 */
const validateItemCreation = [
  body('restaurant_id')
    .notEmpty()
    .withMessage('Restaurant ID is required')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  body('category_id')
    .notEmpty()
    .withMessage('Category ID is required')
    .isUUID()
    .withMessage('Invalid category ID format'),
  
  body('name')
    .notEmpty()
    .withMessage('Item name is required')
    .isString()
    .isLength({ min: 2, max: 255 })
    .withMessage('Item name must be between 2 and 255 characters'),
  
  body('description')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
  
  body('image_url')
    .optional()
    .isURL()
    .withMessage('Invalid image URL format'),
  
  body('price')
    .notEmpty()
    .withMessage('Price is required')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  
  body('original_price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Original price must be a positive number'),
  
  body('discount_percentage')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Discount percentage must be between 0 and 100'),
  
  body('is_available')
    .optional()
    .isBoolean()
    .withMessage('Availability status must be a boolean'),
  
  body('is_featured')
    .optional()
    .isBoolean()
    .withMessage('Featured status must be a boolean'),
  
  body('is_vegetarian')
    .optional()
    .isBoolean()
    .withMessage('Vegetarian status must be a boolean'),
  
  body('is_vegan')
    .optional()
    .isBoolean()
    .withMessage('Vegan status must be a boolean'),
  
  body('is_gluten_free')
    .optional()
    .isBoolean()
    .withMessage('Gluten-free status must be a boolean'),
  
  body('is_spicy')
    .optional()
    .isBoolean()
    .withMessage('Spicy status must be a boolean'),
  
  body('prep_time')
    .optional()
    .isString()
    .isLength({ max: 50 })
    .withMessage('Preparation time must not exceed 50 characters'),
  
  body('serving_size')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('Serving size must not exceed 100 characters'),
  
  body('calories')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Calories must be a non-negative integer'),
  
  body('allergens')
    .optional()
    .isArray()
    .withMessage('Allergens must be an array'),
  
  body('allergens.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each allergen must be between 1 and 50 characters'),
  
  body('dietary_info')
    .optional()
    .isObject()
    .withMessage('Dietary info must be an object'),
  
  body('display_order')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Display order must be a non-negative integer'),
  
  body('customization_options')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Customization options must not exceed 2000 characters'),
  
  // Custom validation: if original_price is provided, it should be greater than or equal to price
  body().custom((value, { req }) => {
    const price = parseFloat(req.body.price);
    const originalPrice = parseFloat(req.body.original_price);
    
    if (originalPrice && originalPrice < price) {
      throw new Error('Original price must be greater than or equal to price');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate menu item update data
 */
const validateItemUpdate = [
  body('name')
    .optional()
    .isString()
    .isLength({ min: 2, max: 255 })
    .withMessage('Item name must be between 2 and 255 characters'),
  
  body('description')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
  
  body('image_url')
    .optional()
    .isURL()
    .withMessage('Invalid image URL format'),
  
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  
  body('original_price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Original price must be a positive number'),
  
  body('discount_percentage')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Discount percentage must be between 0 and 100'),
  
  body('is_available')
    .optional()
    .isBoolean()
    .withMessage('Availability status must be a boolean'),
  
  body('is_featured')
    .optional()
    .isBoolean()
    .withMessage('Featured status must be a boolean'),
  
  body('is_vegetarian')
    .optional()
    .isBoolean()
    .withMessage('Vegetarian status must be a boolean'),
  
  body('is_vegan')
    .optional()
    .isBoolean()
    .withMessage('Vegan status must be a boolean'),
  
  body('is_gluten_free')
    .optional()
    .isBoolean()
    .withMessage('Gluten-free status must be a boolean'),
  
  body('is_spicy')
    .optional()
    .isBoolean()
    .withMessage('Spicy status must be a boolean'),
  
  body('prep_time')
    .optional()
    .isString()
    .isLength({ max: 50 })
    .withMessage('Preparation time must not exceed 50 characters'),
  
  body('serving_size')
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage('Serving size must not exceed 100 characters'),
  
  body('calories')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Calories must be a non-negative integer'),
  
  body('allergens')
    .optional()
    .isArray()
    .withMessage('Allergens must be an array'),
  
  body('allergens.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each allergen must be between 1 and 50 characters'),
  
  body('dietary_info')
    .optional()
    .isObject()
    .withMessage('Dietary info must be an object'),
  
  body('display_order')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Display order must be a non-negative integer'),
  
  body('customization_options')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Customization options must not exceed 2000 characters'),
  
  // Custom validation: if original_price is provided, it should be greater than or equal to price
  body().custom((value, { req }) => {
    const price = req.body.price ? parseFloat(req.body.price) : null;
    const originalPrice = req.body.original_price ? parseFloat(req.body.original_price) : null;
    
    if (price && originalPrice && originalPrice < price) {
      throw new Error('Original price must be greater than or equal to price');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate menu search parameters
 */
const validateMenuSearch = [
  query('restaurant_id')
    .notEmpty()
    .withMessage('Restaurant ID is required')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  query('query')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  
  query('category_id')
    .optional()
    .isUUID()
    .withMessage('Invalid category ID format'),
  
  query('min_price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum price must be a positive number'),
  
  query('max_price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Maximum price must be a positive number'),
  
  query('is_vegetarian')
    .optional()
    .isBoolean()
    .withMessage('Vegetarian filter must be a boolean'),
  
  query('is_vegan')
    .optional()
    .isBoolean()
    .withMessage('Vegan filter must be a boolean'),
  
  query('is_gluten_free')
    .optional()
    .isBoolean()
    .withMessage('Gluten-free filter must be a boolean'),
  
  query('is_spicy')
    .optional()
    .isBoolean()
    .withMessage('Spicy filter must be a boolean'),
  
  // Custom validation: min_price should be less than or equal to max_price
  query().custom((value, { req }) => {
    const minPrice = req.query.min_price ? parseFloat(req.query.min_price) : null;
    const maxPrice = req.query.max_price ? parseFloat(req.query.max_price) : null;
    
    if (minPrice && maxPrice && minPrice > maxPrice) {
      throw new Error('Minimum price must be less than or equal to maximum price');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate reordering data
 */
const validateReordering = [
  body('orders')
    .isArray({ min: 1 })
    .withMessage('Orders array is required and must have at least one element'),
  
  body('orders.*.id')
    .notEmpty()
    .withMessage('Order item ID is required')
    .isUUID()
    .withMessage('Invalid order item ID format'),
  
  body('orders.*.display_order')
    .isInt({ min: 0 })
    .withMessage('Display order must be a non-negative integer'),
  
  // Custom validation: check for duplicate display orders
  body().custom((value, { req }) => {
    const orders = req.body.orders || [];
    const displayOrders = orders.map(order => order.display_order);
    const uniqueOrders = [...new Set(displayOrders)];
    
    if (displayOrders.length !== uniqueOrders.length) {
      throw new Error('Duplicate display orders are not allowed');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate item rating data
 */
const validateItemRating = [
  body('rating')
    .notEmpty()
    .withMessage('Rating is required')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be an integer between 1 and 5'),
  
  handleValidationErrors
];

/**
 * Validate restaurant ID parameter
 */
const validateRestaurantId = [
  query('restaurant_id')
    .notEmpty()
    .withMessage('Restaurant ID is required')
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  handleValidationErrors
];

/**
 * Validate category ID parameter
 */
const validateCategoryId = [
  param('categoryId')
    .isUUID()
    .withMessage('Invalid category ID format'),
  
  handleValidationErrors
];

/**
 * Validate item ID parameter
 */
const validateItemId = [
  param('itemId')
    .isUUID()
    .withMessage('Invalid item ID format'),
  
  handleValidationErrors
];

/**
 * Validate toggle status data
 */
const validateToggleStatus = [
  body('is_active')
    .notEmpty()
    .withMessage('Status is required')
    .isBoolean()
    .withMessage('Status must be a boolean'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateCategoryCreation,
  validateCategoryUpdate,
  validateItemCreation,
  validateItemUpdate,
  validateMenuSearch,
  validateReordering,
  validateItemRating,
  validateRestaurantId,
  validateCategoryId,
  validateItemId,
  validateToggleStatus,
};
