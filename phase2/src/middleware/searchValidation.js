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
    .isIn(['name', 'rating', 'review_count', 'created_at', 'updated_at', 'distance'])
    .withMessage('Sort field must be one of: name, rating, review_count, created_at, updated_at, distance'),
  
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
  
  // Custom validation: min_rating should be less than or equal to max_rating
  query().custom((value, { req }) => {
    const minRating = req.query.minRating ? parseFloat(req.query.minRating) : null;
    const maxRating = req.query.maxRating ? parseFloat(req.query.maxRating) : null;
    
    if (minRating && maxRating && minRating > maxRating) {
      throw new Error('Minimum rating must be less than or equal to maximum rating');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate menu item search parameters
 */
const validateMenuItemSearch = [
  query('query')
    .optional()
    .isString()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  
  query('restaurant_id')
    .optional()
    .isUUID()
    .withMessage('Invalid restaurant ID format'),
  
  query('category_id')
    .optional()
    .isUUID()
    .withMessage('Invalid category ID format'),
  
  query('dietary_filters')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          if (typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('Dietary filters must be an object');
          }
          return true;
        } catch (error) {
          throw new Error('Invalid dietary filters JSON format');
        }
      }
      return true;
    }),
  
  query('price_range')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          if (typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('Price range must be an object');
          }
          
          if (parsed.min !== undefined && (typeof parsed.min !== 'number' || parsed.min < 0)) {
            throw new Error('Minimum price must be a positive number');
          }
          
          if (parsed.max !== undefined && (typeof parsed.max !== 'number' || parsed.max < 0)) {
            throw new Error('Maximum price must be a positive number');
          }
          
          if (parsed.min !== undefined && parsed.max !== undefined && parsed.min > parsed.max) {
            throw new Error('Minimum price must be less than or equal to maximum price');
          }
          
          return true;
        } catch (error) {
          throw new Error('Invalid price range JSON format');
        }
      }
      return true;
    }),
  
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
    .isIn(['price', 'rating', 'name', 'popularity'])
    .withMessage('Sort field must be one of: price, rating, name, popularity'),
  
  query('sort_order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be either asc or desc'),
  
  handleValidationErrors
];

/**
 * Validate recommendation request
 */
const validateRecommendations = [
  body('userPreferences')
    .optional()
    .isObject()
    .withMessage('User preferences must be an object'),
  
  body('userPreferences.cuisinePreferences')
    .optional()
    .isArray()
    .withMessage('Cuisine preferences must be an array'),
  
  body('userPreferences.cuisinePreferences.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each cuisine preference must be between 1 and 50 characters'),
  
  body('userPreferences.dietaryRestrictions')
    .optional()
    .isArray()
    .withMessage('Dietary restrictions must be an array'),
  
  body('userPreferences.dietaryRestrictions.*')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each dietary restriction must be between 1 and 50 characters'),
  
  body('userPreferences.priceRange')
    .optional()
    .isIn(['budget', 'moderate', 'expensive'])
    .withMessage('Price range must be one of: budget, moderate, expensive'),
  
  body('userPreferences.location')
    .optional()
    .isString()
    .isLength({ min: 1, max: 200 })
    .withMessage('Location must be between 1 and 200 characters'),
  
  body('userPreferences.minRating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('Minimum rating must be between 1 and 5'),
  
  body('userPreferences.pastOrders')
    .optional()
    .isArray()
    .withMessage('Past orders must be an array'),
  
  body('context')
    .optional()
    .isObject()
    .withMessage('Context must be an object'),
  
  body('context.city')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('City must be between 2 and 100 characters'),
  
  body('context.cuisine_type')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type must be between 2 and 100 characters'),
  
  body('context.limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20'),
  
  handleValidationErrors
];

/**
 * Validate location-based search
 */
const validateLocationSearch = [
  query('latitude')
    .notEmpty()
    .withMessage('Latitude is required')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  
  query('longitude')
    .notEmpty()
    .withMessage('Longitude is required')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  
  query('radius')
    .optional()
    .isFloat({ min: 0.1, max: 100 })
    .withMessage('Search radius must be between 0.1 and 100 km'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  
  query('cuisine_type')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type must be between 2 and 100 characters'),
  
  handleValidationErrors
];

/**
 * Validate analytics query
 */
const validateAnalyticsQuery = [
  query('start_date')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO 8601 date'),
  
  query('end_date')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid ISO 8601 date'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limit must be between 1 and 1000'),
  
  // Custom validation: start_date should be before end_date
  query().custom((value, { req }) => {
    const startDate = req.query.start_date ? new Date(req.query.start_date) : null;
    const endDate = req.query.end_date ? new Date(req.query.end_date) : null;
    
    if (startDate && endDate && startDate >= endDate) {
      throw new Error('Start date must be before end date');
    }
    
    return true;
  }),
  
  handleValidationErrors
];

/**
 * Validate search suggestions
 */
const validateSearchSuggestions = [
  query('query')
    .notEmpty()
    .withMessage('Query is required')
    .isString()
    .isLength({ min: 2, max: 50 })
    .withMessage('Query must be between 2 and 50 characters'),
  
  query('type')
    .optional()
    .isIn(['restaurant', 'cuisine', 'menu_item'])
    .withMessage('Type must be one of: restaurant, cuisine, menu_item'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20'),
  
  handleValidationErrors
];

/**
 * Validate trending search
 */
const validateTrendingSearch = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  
  query('city')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('City must be between 2 and 100 characters'),
  
  query('cuisine_type')
    .optional()
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Cuisine type must be between 2 and 100 characters'),
  
  query('time_period')
    .optional()
    .isIn(['day', 'week', 'month'])
    .withMessage('Time period must be one of: day, week, month'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateRestaurantSearch,
  validateMenuItemSearch,
  validateRecommendations,
  validateLocationSearch,
  validateAnalyticsQuery,
  validateSearchSuggestions,
  validateTrendingSearch,
};
