const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const SearchService = require('../services/searchService');
const {
  validateRestaurantSearch,
  validateMenuItemSearch,
  validateRecommendations,
  validateLocationSearch,
  validateAnalyticsQuery
} = require('../middleware/searchValidation');

const router = express.Router();
const searchService = new SearchService();

/**
 * @swagger
 * /api/search/restaurants:
 *   get:
 *     summary: Search restaurants with advanced filtering
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: query
 *         schema:
 *           type: string
 *         description: Search query (name, description, cuisine)
 *         example: "Italian pizza"
 *       - in: query
 *         name: cuisine_type
 *         schema:
 *           type: string
 *         description: Filter by cuisine type
 *         example: "Italian"
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *         description: Filter by city
 *         example: "New York"
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: Filter by state
 *         example: "NY"
 *       - in: query
 *         name: min_rating
 *         schema:
 *           type: number
 *           minimum: 1
 *           maximum: 5
 *         description: Minimum rating filter
 *         example: 4
 *       - in: query
 *         name: max_rating
 *         schema:
 *           type: number
 *           minimum: 1
 *           maximum: 5
 *         description: Maximum rating filter
 *         example: 5
 *       - in: query
 *         name: is_delivery_available
 *         schema:
 *           type: boolean
 *         description: Filter by delivery availability
 *         example: true
 *       - in: query
 *         name: latitude
 *         schema:
 *           type: number
 *           format: decimal
 *         description: Latitude for location-based search
 *         example: 40.7128
 *       - in: query
 *         name: longitude
 *         schema:
 *           type: number
 *           format: decimal
 *         description: Longitude for location-based search
 *         example: -74.0060
 *       - in: query
 *         name: radius
 *         schema:
 *           type: number
 *           format: decimal
 *         description: Search radius in kilometers
 *         example: 10
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *         example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of results per page
 *         example: 20
 *       - in: query
 *         name: sort_by
 *         schema:
 *           type: string
 *           enum: [name, rating, review_count, created_at, updated_at, distance]
 *           default: rating
 *         description: Sort field
 *         example: rating
 *       - in: query
 *         name: sort_order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort order
 *         example: desc
 *     responses:
 *       200:
 *         description: Restaurant search completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Restaurant search completed"
 *                 data:
 *                   type: object
 *                   properties:
 *                     restaurants:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           restaurant_id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           cuisine_type:
 *                             type: string
 *                           rating:
 *                             type: number
 *                           review_count:
 *                             type: integer
 *                           distance_km:
 *                             type: number
 *                           menu_items_count:
 *                             type: integer
 *                           popular_items:
 *                             type: array
 *                           is_favorited:
 *                             type: boolean
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                           example: 1
 *                         limit:
 *                           type: integer
 *                           example: 20
 *                         total:
 *                           type: integer
 *                           example: 50
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *                     ai_enhanced:
 *                       type: boolean
 *                       example: true
 */
router.get('/restaurants', validateRestaurantSearch, asyncHandler(async (req, res) => {
  const searchParams = {
    ...req.query,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  const userContext = {
    user_id: req.user?.user_id,
    session_id: req.session?.id,
    ip_address: req.ip,
    user_agent: req.get('User-Agent')
  };

  const result = await searchService.searchRestaurants(searchParams, userContext);
  res.json(result);
}));

/**
 * @swagger
 * /api/search/menu-items:
 *   get:
 *     summary: Search menu items across restaurants
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: query
 *         schema:
 *           type: string
 *         description: Search query for menu items
 *         example: "pizza"
 *       - in: query
 *         name: restaurant_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: category_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by category ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: dietary_filters
 *         schema:
 *           type: object
 *         description: Dietary restrictions
 *         example: {"vegetarian": true, "vegan": false}
 *       - in: query
 *         name: price_range
 *         schema:
 *           type: object
 *         description: Price range filter
 *         example: {"min": 10, "max": 30}
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *         example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Number of results per page
 *         example: 20
 *       - in: query
 *         name: sort_by
 *         schema:
 *           type: string
 *           enum: [price, rating, name, popularity]
 *           default: popularity
 *         description: Sort field
 *         example: popularity
 *       - in: query
 *         name: sort_order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort order
 *         example: desc
 *     responses:
 *       200:
 *         description: Menu items search completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Menu items search completed"
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           item_id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           description:
 *                             type: string
 *                           price:
 *                             type: number
 *                           restaurant_name:
 *                             type: string
 *                           restaurant_slug:
 *                             type: string
 *                           category_name:
 *                             type: string
 *                           avg_rating:
 *                             type: number
 *                           order_count:
 *                             type: integer
 *                           is_vegetarian:
 *                             type: boolean
 *                           is_vegan:
 *                             type: boolean
 *                           is_gluten_free:
 *                             type: boolean
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                           example: 1
 *                         limit:
 *                           type: integer
 *                           example: 20
 *                         total:
 *                           type: integer
 *                           example: 100
 *                         totalPages:
 *                           type: integer
 *                           example: 5
 */
router.get('/menu-items', validateMenuItemSearch, asyncHandler(async (req, res) => {
  const searchParams = {
    ...req.query,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  // Parse JSON query parameters
  if (req.query.dietary_filters) {
    try {
      searchParams.dietary_filters = JSON.parse(req.query.dietary_filters);
    } catch (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Invalid dietary_filters format'
      });
    }
  }

  if (req.query.price_range) {
    try {
      searchParams.price_range = JSON.parse(req.query.price_range);
    } catch (error) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Invalid price_range format'
      });
    }
  }

  const userContext = {
    user_id: req.user?.user_id,
    session_id: req.session?.id,
    ip_address: req.ip,
    user_agent: req.get('User-Agent')
  };

  const result = await searchService.searchMenuItems(searchParams, userContext);
  res.json(result);
}));

/**
 * @swagger
 * /api/search/recommendations:
 *   post:
 *     summary: Get personalized restaurant recommendations
 *     tags: [Search]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userPreferences:
 *                 type: object
 *                 properties:
 *                   cuisinePreferences:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["Italian", "Mexican", "Asian"]
 *                   dietaryRestrictions:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["vegetarian"]
 *                   priceRange:
 *                     type: string
 *                     enum: [budget, moderate, expensive]
 *                     example: "moderate"
 *                   location:
 *                     type: string
 *                     example: "New York, NY"
 *                   minRating:
 *                     type: number
 *                     minimum: 1
 *                     maximum: 5
 *                     example: 4
 *                   pastOrders:
 *                     type: array
 *                     items:
 *                       type: object
 *                     example: [{"restaurant_id": "123", "cuisine": "Italian"}]
 *               context:
 *                 type: object
 *                 properties:
 *                   city:
 *                     type: string
 *                     example: "New York"
 *                   cuisine_type:
 *                     type: string
 *                     example: "Italian"
 *                   limit:
 *                     type: integer
 *                     minimum: 1
 *                     maximum: 20
 *                     example: 10
 *     responses:
 *       200:
 *         description: Recommendations generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "AI-powered recommendations generated"
 *                 data:
 *                   type: object
 *                   properties:
 *                     recommendations:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           restaurant_id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           cuisine_type:
 *                             type: string
 *                           rating:
 *                             type: number
 *                           reason:
 *                             type: string
 *                             example: "Highly rated Italian restaurant"
 *                           confidence:
 *                             type: number
 *                             example: 0.9
 *                     explanation:
 *                       type: string
 *                       example: "Based on your preferences for Italian cuisine and high ratings"
 *                     ai_generated:
 *                       type: boolean
 *                       example: true
 */
router.post('/recommendations', authenticate, validateRecommendations, asyncHandler(async (req, res) => {
  const { userPreferences, context = {} } = req.body;
  
  const userContext = {
    user_id: req.user.user_id,
    session_id: req.session?.id,
    ip_address: req.ip,
    user_agent: req.get('User-Agent'),
    ...context
  };

  const result = await searchService.getRecommendations(userPreferences, userContext);
  res.json(result);
}));

/**
 * @swagger
 * /api/search/trending:
 *   get:
 *     summary: Get trending restaurants
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Number of results
 *         example: 10
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *         description: Filter by city
 *         example: "New York"
 *       - in: query
 *         name: cuisine_type
 *         schema:
 *           type: string
 *         description: Filter by cuisine type
 *         example: "Italian"
 *       - in: query
 *         name: time_period
 *         schema:
 *           type: string
 *           enum: [day, week, month]
 *           default: week
 *         description: Time period for trending calculation
 *         example: "week"
 *     responses:
 *       200:
 *         description: Trending restaurants retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Trending restaurants retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       restaurant_id:
 *                         type: string
 *                         format: uuid
 *                       name:
 *                         type: string
 *                       cuisine_type:
 *                         type: string
 *                       rating:
 *                         type: number
 *                       review_count:
 *                         type: integer
 *                       menu_items_count:
 *                         type: integer
 *                       popular_items:
 *                         type: array
 */
router.get('/trending', asyncHandler(async (req, res) => {
  const options = {
    limit: parseInt(req.query.limit) || 10,
    city: req.query.city,
    cuisine_type: req.query.cuisine_type,
    time_period: req.query.time_period || 'week'
  };

  const result = await searchService.getTrendingRestaurants(options);
  res.json(result);
}));

/**
 * @swagger
 * /api/search/nearby:
 *   get:
 *     summary: Get nearby restaurants based on location
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: latitude
 *         required: true
 *         schema:
 *           type: number
 *           format: decimal
 *         description: User's latitude
 *         example: 40.7128
 *       - in: query
 *         name: longitude
 *         required: true
 *         schema:
 *           type: number
 *           format: decimal
 *         description: User's longitude
 *         example: -74.0060
 *       - in: query
 *         name: radius
 *         schema:
 *           type: number
 *           format: decimal
 *           minimum: 0.1
 *           maximum: 100
 *           default: 10
 *         description: Search radius in kilometers
 *         example: 10
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *         description: Number of results
 *         example: 20
 *       - in: query
 *         name: cuisine_type
 *         schema:
 *           type: string
 *         description: Filter by cuisine type
 *         example: "Italian"
 *     responses:
 *       200:
 *         description: Nearby restaurants retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Nearby restaurants retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       restaurant_id:
 *                         type: string
 *                         format: uuid
 *                       name:
 *                         type: string
 *                       cuisine_type:
 *                         type: string
 *                       rating:
 *                         type: number
 *                       distance_km:
 *                         type: number
 *                         example: 2.5
 *                       menu_items_count:
 *                         type: integer
 *                       popular_items:
 *                         type: array
 */
router.get('/nearby', validateLocationSearch, asyncHandler(async (req, res) => {
  const { latitude, longitude } = req.query;
  
  const options = {
    radius: parseFloat(req.query.radius) || 10,
    limit: parseInt(req.query.limit) || 20,
    cuisine_type: req.query.cuisine_type
  };

  const result = await searchService.getNearbyRestaurants(
    parseFloat(latitude),
    parseFloat(longitude),
    options
  );
  
  res.json(result);
}));

/**
 * @swagger
 * /api/search/analytics:
 *   get:
 *     summary: Get search analytics (admin only)
 *     tags: [Search]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for analytics
 *         example: "2024-01-01"
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for analytics
 *         example: "2024-01-31"
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 1000
 *           default: 100
 *         description: Number of results
 *         example: 100
 *     responses:
 *       200:
 *         description: Search analytics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Search analytics retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       search_query:
 *                         type: string
 *                         example: "Italian pizza"
 *                       search_type:
 *                         type: string
 *                         example: "text"
 *                       search_count:
 *                         type: integer
 *                         example: 150
 *                       avg_results:
 *                         type: number
 *                         example: 12.5
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden - Admin access required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/analytics', authenticate, asyncHandler(async (req, res) => {
  // Check if user is admin
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Admin access required'
    });
  }

  const options = {
    start_date: req.query.start_date,
    end_date: req.query.end_date,
    limit: parseInt(req.query.limit) || 100
  };

  const result = await searchService.getSearchAnalytics(options);
  res.json(result);
}));

/**
 * @swagger
 * /api/search/suggestions:
 *   get:
 *     summary: Get search suggestions and auto-complete
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: query
 *         required: true
 *         schema:
 *           type: string
 *           minLength: 2
 *         description: Partial search query
 *         example: "piz"
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [restaurant, cuisine, menu_item]
 *           default: restaurant
 *         description: Type of suggestions
 *         example: restaurant
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 20
 *           default: 10
 *         description: Number of suggestions
 *         example: 10
 *     responses:
 *       200:
 *         description: Search suggestions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Search suggestions retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     suggestions:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           text:
 *                             type: string
 *                             example: "Pizza Palace"
 *                           type:
 *                             type: string
 *                             example: "restaurant"
 *                           count:
 *                             type: integer
 *                             example: 5
 */
router.get('/suggestions', asyncHandler(async (req, res) => {
  const { query, type = 'restaurant', limit = 10 } = req.query;
  
  if (!query || query.length < 2) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Query must be at least 2 characters'
    });
  }

  // This is a simplified implementation
  // In production, you'd use more sophisticated auto-complete algorithms
  let suggestions = [];

  switch (type) {
    case 'restaurant':
      suggestions = await searchService.getRestaurantSuggestions(query, limit);
      break;
    case 'cuisine':
      suggestions = await searchService.getCuisineSuggestions(query, limit);
      break;
    case 'menu_item':
      suggestions = await searchService.getMenuItemSuggestions(query, limit);
      break;
    default:
      suggestions = await searchService.getRestaurantSuggestions(query, limit);
  }

  res.json({
    success: true,
    message: 'Search suggestions retrieved successfully',
    data: {
      suggestions,
      type
    }
  });
}));

module.exports = router;
