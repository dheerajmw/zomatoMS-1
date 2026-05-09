const { body, validationResult } = require('express-validator');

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
 * Validate AI recommendation request
 */
const validateAIRecommendationRequest = [
  body('userPreferences')
    .notEmpty()
    .withMessage('User preferences are required')
    .isObject()
    .withMessage('User preferences must be an object'),
  
  body('userPreferences.cuisinePreferences')
    .optional()
    .isArray()
    .withMessage('Cuisine preferences must be an array'),
  
  body('userPreferences.cuisinePreferences.*')
    .optional()
    .isString()
    .withMessage('Cuisine preference must be a string'),
  
  body('userPreferences.dietaryRestrictions')
    .optional()
    .isArray()
    .withMessage('Dietary restrictions must be an array'),
  
  body('userPreferences.dietaryRestrictions.*')
    .optional()
    .isString()
    .withMessage('Dietary restriction must be a string'),
  
  body('userPreferences.priceRange')
    .optional()
    .isIn(['budget', 'moderate', 'expensive'])
    .withMessage('Price range must be one of: budget, moderate, expensive'),
  
  body('userPreferences.location')
    .optional()
    .isString()
    .withMessage('Location must be a string'),
  
  body('userPreferences.minRating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('Minimum rating must be between 1 and 5'),
  
  body('availableRestaurants')
    .optional()
    .isArray()
    .withMessage('Available restaurants must be an array'),
  
  handleValidationErrors
];

/**
 * Validate AI chat request
 */
const validateAIChatRequest = [
  body('message')
    .notEmpty()
    .withMessage('Message is required')
    .isString()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters'),
  
  body('conversationHistory')
    .optional()
    .isArray()
    .withMessage('Conversation history must be an array'),
  
  body('conversationHistory.*.role')
    .optional()
    .isIn(['user', 'assistant'])
    .withMessage('Conversation role must be either user or assistant'),
  
  body('conversationHistory.*.content')
    .optional()
    .isString()
    .withMessage('Conversation content must be a string'),
  
  handleValidationErrors
];

/**
 * Validate content generation request
 */
const validateContentGenerationRequest = [
  body('restaurantInfo')
    .notEmpty()
    .withMessage('Restaurant information is required')
    .isObject()
    .withMessage('Restaurant information must be an object'),
  
  body('restaurantInfo.name')
    .notEmpty()
    .withMessage('Restaurant name is required')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Restaurant name must be between 2 and 100 characters'),
  
  body('restaurantInfo.cuisineType')
    .optional()
    .isString()
    .withMessage('Cuisine type must be a string'),
  
  body('restaurantInfo.location')
    .optional()
    .isString()
    .withMessage('Location must be a string'),
  
  body('restaurantInfo.rating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  
  body('restaurantInfo.specialties')
    .optional()
    .isArray()
    .withMessage('Specialties must be an array'),
  
  body('contentType')
    .optional()
    .isIn(['description', 'tagline', 'menu_highlight'])
    .withMessage('Content type must be one of: description, tagline, menu_highlight'),
  
  handleValidationErrors
];

/**
 * Validate sentiment analysis request
 */
const validateSentimentAnalysisRequest = [
  body('reviews')
    .isArray({ min: 1 })
    .withMessage('Reviews must be an array with at least one element'),
  
  body('reviews.*')
    .isString()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Each review must be a string between 1 and 1000 characters'),
  
  handleValidationErrors
];

/**
 * Validate menu optimization request
 */
const validateMenuOptimizationRequest = [
  body('menuData')
    .notEmpty()
    .withMessage('Menu data is required')
    .isObject()
    .withMessage('Menu data must be an object'),
  
  body('menuData.items')
    .optional()
    .isArray()
    .withMessage('Menu items must be an array'),
  
  body('menuData.items.*.name')
    .optional()
    .isString()
    .withMessage('Item name must be a string'),
  
  body('menuData.items.*.price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Item price must be a positive number'),
  
  body('menuData.items.*.orders')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Item orders must be a non-negative integer'),
  
  body('menuData.items.*.rating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('Item rating must be between 1 and 5'),
  
  body('menuData.performance')
    .optional()
    .isObject()
    .withMessage('Performance data must be an object'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateAIRecommendationRequest,
  validateAIChatRequest,
  validateContentGenerationRequest,
  validateSentimentAnalysisRequest,
  validateMenuOptimizationRequest,
};
