const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const RestaurantService = require('../services/restaurantService');
const {
  validateRestaurantRegistration,
  validateRestaurantUpdate,
  validateRestaurantSearch,
  validateRestaurantVerification
} = require('../middleware/restaurantValidation');

const router = express.Router();
const restaurantService = new RestaurantService();

/**
 * @swagger
 * components:
 *   schemas:
 *     Restaurant:
 *       type: object
 *       required:
 *         - restaurant_id
 *         - owner_id
 *         - name
 *         - cuisine_type
 *       properties:
 *         restaurant_id:
 *           type: string
 *           format: uuid
 *         owner_id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           maxLength: 255
 *         description:
 *           type: string
 *         cuisine_type:
 *           type: string
 *           maxLength: 100
 *         phone:
 *           type: string
 *           maxLength: 20
 *         email:
 *           type: string
 *           maxLength: 255
 *         address_line_1:
 *           type: string
 *           maxLength: 255
 *         city:
 *           type: string
 *           maxLength: 100
 *         state:
 *           type: string
 *           maxLength: 100
 *         postal_code:
 *           type: string
 *           maxLength: 20
 *         country:
 *           type: string
 *           maxLength: 100
 *         latitude:
 *           type: number
 *           format: decimal
 *         longitude:
 *           type: number
 *           format: decimal
 *         operating_hours:
 *           type: object
 *         delivery_radius:
 *           type: number
 *           format: decimal
 *         min_order_amount:
 *           type: number
 *           format: decimal
 *         delivery_charge:
 *           type: number
 *           format: decimal
 *         is_delivery_available:
 *           type: boolean
 *         rating:
 *           type: number
 *           format: decimal
 *         review_count:
 *           type: integer
 *         is_active:
 *           type: boolean
 *         is_verified:
 *           type: boolean
 *         is_featured:
 *           type: boolean
 *         verification_status:
 *           type: string
 *           enum: [pending, approved, rejected]
 *         logo_url:
 *           type: string
 *           maxLength: 500
 *         banner_url:
 *           type: string
 *           maxLength: 500
 *         slug:
 *           type: string
 *           maxLength: 255
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/restaurants:
 *   post:
 *     summary: Register a new restaurant
 *     tags: [Restaurants]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - cuisine_type
 *             properties:
 *               name:
 *                 type: string
 *                 maxLength: 255
 *                 example: "Pizza Palace"
 *               description:
 *                 type: string
 *                 example: "Authentic Italian pizza with fresh ingredients"
 *               cuisine_type:
 *                 type: string
 *                 maxLength: 100
 *                 example: "Italian"
 *               phone:
 *                 type: string
 *                 maxLength: 20
 *                 example: "+1234567890"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "info@pizzapalace.com"
 *               address_line_1:
 *                 type: string
 *                 maxLength: 255
 *                 example: "123 Main Street"
 *               city:
 *                 type: string
 *                 maxLength: 100
 *                 example: "New York"
 *               state:
 *                 type: string
 *                 maxLength: 100
 *                 example: "NY"
 *               postal_code:
 *                 type: string
 *                 maxLength: 20
 *                 example: "10001"
 *               country:
 *                 type: string
 *                 maxLength: 100
 *                 example: "USA"
 *               latitude:
 *                 type: number
 *                 format: decimal
 *                 example: 40.7128
 *               longitude:
 *                 type: number
 *                 format: decimal
 *                 example: -74.0060
 *               operating_hours:
 *                 type: object
 *                 example:
 *                   monday: "09:00-22:00"
 *                   tuesday: "09:00-22:00"
 *               delivery_radius:
 *                 type: number
 *                 format: decimal
 *                 example: 10.00
 *               min_order_amount:
 *                 type: number
 *                 format: decimal
 *                 example: 15.00
 *               delivery_charge:
 *                 type: number
 *                 format: decimal
 *                 example: 5.00
 *               is_delivery_available:
 *                 type: boolean
 *                 example: true
 *               license_number:
 *                 type: string
 *                 maxLength: 100
 *                 example: "REST123456"
 *               website:
 *                 type: string
 *                 maxLength: 500
 *                 example: "https://pizzapalace.com"
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["pizza", "italian", "dine-in", "delivery"]
 *     responses:
 *       201:
 *         description: Restaurant registered successfully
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
 *                   example: "Restaurant registered successfully. Pending verification."
 *                 data:
 *                   $ref: '#/components/schemas/Restaurant'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', authenticate, validateRestaurantRegistration, asyncHandler(async (req, res) => {
  // Add owner_id from authenticated user
  const restaurantData = {
    ...req.body,
    owner_id: req.user.user_id
  };

  const result = await restaurantService.register(restaurantData);
  res.status(201).json(result);
}));

/**
 * @swagger
 * /api/restaurants/search:
 *   get:
 *     summary: Search restaurants
 *     tags: [Restaurants]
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
 *           enum: [name, rating, review_count, created_at, updated_at]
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
 *         description: Search completed successfully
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
 *                         $ref: '#/components/schemas/Restaurant'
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
 */
router.get('/search', validateRestaurantSearch, asyncHandler(async (req, res) => {
  const searchParams = {
    ...req.query,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  const result = await restaurantService.searchRestaurants(searchParams);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/featured:
 *   get:
 *     summary: Get featured restaurants
 *     tags: [Restaurants]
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
 *     responses:
 *       200:
 *         description: Featured restaurants retrieved successfully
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
 *                   example: "Featured restaurants retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Restaurant'
 */
router.get('/featured', asyncHandler(async (req, res) => {
  const options = {
    limit: parseInt(req.query.limit) || 10,
    city: req.query.city,
    cuisine_type: req.query.cuisine_type
  };

  const result = await restaurantService.getFeaturedRestaurants(options);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/cuisine/{cuisineType}:
 *   get:
 *     summary: Get restaurants by cuisine type
 *     tags: [Restaurants]
 *     parameters:
 *       - in: path
 *         name: cuisineType
 *         required: true
 *         schema:
 *           type: string
 *         description: Cuisine type
 *         example: "Italian"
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
 *     responses:
 *       200:
 *         description: Restaurants by cuisine retrieved successfully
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
 *                   example: "Restaurants by cuisine retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Restaurant'
 */
router.get('/cuisine/:cuisineType', asyncHandler(async (req, res) => {
  const { cuisineType } = req.params;
  const options = {
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  const result = await restaurantService.getRestaurantsByCuisine(cuisineType, options);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/{restaurantId}:
 *   get:
 *     summary: Get restaurant details by ID
 *     tags: [Restaurants]
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Restaurant details retrieved successfully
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
 *                   example: "Restaurant details retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     restaurant:
 *                       $ref: '#/components/schemas/Restaurant'
 *                     statistics:
 *                       type: object
 *                       properties:
 *                         menu_items_count:
 *                           type: integer
 *                           example: 25
 *                         recent_reviews_count:
 *                           type: integer
 *                           example: 8
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:restaurantId', asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const result = await restaurantService.getRestaurantDetails(restaurantId);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/slug/{slug}:
 *   get:
 *     summary: Get restaurant details by slug
 *     tags: [Restaurants]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Restaurant slug
 *         example: "pizza-palace"
 *     responses:
 *       200:
 *         description: Restaurant details retrieved successfully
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
 *                   example: "Restaurant details retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     restaurant:
 *                       $ref: '#/components/schemas/Restaurant'
 *                     statistics:
 *                       type: object
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/slug/:slug', asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const result = await restaurantService.getRestaurantBySlug(slug);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/{restaurantId}:
 *   put:
 *     summary: Update restaurant profile
 *     tags: [Restaurants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 maxLength: 255
 *                 example: "Updated Restaurant Name"
 *               description:
 *                 type: string
 *                 example: "Updated description"
 *               phone:
 *                 type: string
 *                 maxLength: 20
 *                 example: "+1234567890"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "updated@restaurant.com"
 *               address_line_1:
 *                 type: string
 *                 maxLength: 255
 *                 example: "456 Updated Street"
 *               city:
 *                 type: string
 *                 maxLength: 100
 *                 example: "Updated City"
 *               state:
 *                 type: string
 *                 maxLength: 100
 *                 example: "UC"
 *               postal_code:
 *                 type: string
 *                 maxLength: 20
 *                 example: "12345"
 *               operating_hours:
 *                 type: object
 *                 example:
 *                   monday: "10:00-23:00"
 *               delivery_radius:
 *                 type: number
 *                 format: decimal
 *                 example: 15.00
 *               min_order_amount:
 *                 type: number
 *                 format: decimal
 *                 example: 20.00
 *               delivery_charge:
 *                 type: number
 *                 format: decimal
 *                 example: 7.00
 *               is_delivery_available:
 *                 type: boolean
 *                 example: true
 *               website:
 *                 type: string
 *                 maxLength: 500
 *                 example: "https://updated-restaurant.com"
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["updated", "restaurant"]
 *     responses:
 *       200:
 *         description: Restaurant profile updated successfully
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
 *                   example: "Restaurant profile updated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Restaurant'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden - Not restaurant owner
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/:restaurantId', authenticate, validateRestaurantUpdate, asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const result = await restaurantService.updateProfile(restaurantId, req.body, req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/{restaurantId}/dashboard:
 *   get:
 *     summary: Get restaurant dashboard data (owner only)
 *     tags: [Restaurants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Dashboard data retrieved successfully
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
 *                   example: "Dashboard data retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     restaurant:
 *                       $ref: '#/components/schemas/Restaurant'
 *                     statistics:
 *                       type: object
 *                       properties:
 *                         rating:
 *                           type: number
 *                           format: decimal
 *                           example: 4.5
 *                         review_count:
 *                           type: integer
 *                           example: 150
 *                         menu_items_count:
 *                           type: integer
 *                           example: 25
 *                         recent_reviews_count:
 *                           type: integer
 *                           example: 8
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden - Not restaurant owner
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:restaurantId/dashboard', authenticate, asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const result = await restaurantService.getDashboardData(restaurantId, req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/{restaurantId}/verify:
 *   post:
 *     summary: Verify restaurant (admin only)
 *     tags: [Restaurants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [approved, rejected]
 *                 description: Verification status
 *                 example: "approved"
 *     responses:
 *       200:
 *         description: Restaurant verification processed successfully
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
 *                   example: "Restaurant approved successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Restaurant'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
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
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/:restaurantId/verify', authenticate, authorize(['admin']), validateRestaurantVerification, asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const { status } = req.body;
  
  const result = await restaurantService.verifyRestaurant(restaurantId, status);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/{restaurantId}/toggle-status:
 *   post:
 *     summary: Toggle restaurant active status (admin only)
 *     tags: [Restaurants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - is_active
 *             properties:
 *               is_active:
 *                 type: boolean
 *                 description: Active status
 *                 example: true
 *     responses:
 *       200:
 *         description: Restaurant status toggled successfully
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
 *                   example: "Restaurant activated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Restaurant'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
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
 *       404:
 *         description: Restaurant not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/:restaurantId/toggle-status', authenticate, authorize(['admin']), asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const { is_active } = req.body;
  
  const result = await restaurantService.toggleRestaurantStatus(restaurantId, is_active);
  res.json(result);
}));

/**
 * @swagger
 * /api/restaurants/my:
 *   get:
 *     summary: Get current user's restaurants
 *     tags: [Restaurants]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User's restaurants retrieved successfully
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
 *                   example: "Restaurants retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Restaurant'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/my', authenticate, asyncHandler(async (req, res) => {
  const result = await restaurantService.getRestaurantsByOwner(req.user.user_id);
  res.json(result);
}));

module.exports = router;
