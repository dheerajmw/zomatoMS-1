const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const MenuService = require('../services/menuService');
const {
  validateCategoryCreation,
  validateCategoryUpdate,
  validateItemCreation,
  validateItemUpdate,
  validateMenuSearch,
  validateReordering,
  validateItemRating
} = require('../middleware/menuValidation');

const router = express.Router();
const menuService = new MenuService();

/**
 * @swagger
 * components:
 *   schemas:
 *     MenuCategory:
 *       type: object
 *       required:
 *         - category_id
 *         - restaurant_id
 *         - name
 *       properties:
 *         category_id:
 *           type: string
 *           format: uuid
 *         restaurant_id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           maxLength: 100
 *         description:
 *           type: string
 *         image_url:
 *           type: string
 *           maxLength: 500
 *         display_order:
 *           type: integer
 *           example: 0
 *         is_active:
 *           type: boolean
 *           example: true
 *         is_featured:
 *           type: boolean
 *           example: false
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 *         items_count:
 *           type: integer
 *           example: 5
 *
 *     MenuItem:
 *       type: object
 *       required:
 *         - item_id
 *         - restaurant_id
 *         - category_id
 *         - name
 *         - price
 *       properties:
 *         item_id:
 *           type: string
 *           format: uuid
 *         restaurant_id:
 *           type: string
 *           format: uuid
 *         category_id:
 *           type: string
 *           format: uuid
 *         name:
 *           type: string
 *           maxLength: 255
 *         description:
 *           type: string
 *         image_url:
 *           type: string
 *           maxLength: 500
 *         price:
 *           type: number
 *           format: decimal
 *           example: 12.99
 *         original_price:
 *           type: number
 *           format: decimal
 *           example: 15.99
 *         discount_percentage:
 *           type: number
 *           format: decimal
 *           example: 20.00
 *         is_available:
 *           type: boolean
 *           example: true
 *         is_featured:
 *           type: boolean
 *           example: false
 *         is_vegetarian:
 *           type: boolean
 *           example: false
 *         is_vegan:
 *           type: boolean
 *           example: false
 *         is_gluten_free:
 *           type: boolean
 *           example: false
 *         is_spicy:
 *           type: boolean
 *           example: false
 *         prep_time:
 *           type: string
 *           example: "15-20 mins"
 *         serving_size:
 *           type: string
 *           example: "1 serving"
 *         calories:
 *           type: integer
 *           example: 350
 *         allergens:
 *           type: array
 *           items:
 *             type: string
 *           example: ["nuts", "dairy"]
 *         dietary_info:
 *           type: object
 *           example: {"protein": "25g", "carbs": "45g"}
 *         display_order:
 *           type: integer
 *           example: 0
 *         order_count:
 *           type: integer
 *           example: 150
 *         avg_rating:
 *           type: number
 *           format: decimal
 *           example: 4.5
 *         review_count:
 *           type: integer
 *           example: 25
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/menu/categories:
 *   post:
 *     summary: Create a new menu category
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - restaurant_id
 *               - name
 *             properties:
 *               restaurant_id:
 *                 type: string
 *                 format: uuid
 *                 example: "123e4567-e89b-12d3-a456-426614174000"
 *               name:
 *                 type: string
 *                 maxLength: 100
 *                 example: "Appetizers"
 *               description:
 *                 type: string
 *                 example: "Start your meal with our delicious appetizers"
 *               image_url:
 *                 type: string
 *                 maxLength: 500
 *                 example: "https://example.com/appetizers.jpg"
 *               display_order:
 *                 type: integer
 *                 example: 1
 *               is_featured:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       201:
 *         description: Menu category created successfully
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
 *                   example: "Menu category created successfully"
 *                 data:
 *                   $ref: '#/components/schemas/MenuCategory'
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
router.post('/categories', authenticate, validateCategoryCreation, asyncHandler(async (req, res) => {
  const result = await menuService.createCategory(req.body);
  res.status(201).json(result);
}));

/**
 * @swagger
 * /api/menu/categories:
 *   get:
 *     summary: Get menu categories for a restaurant
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: include_inactive
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include inactive categories
 *         example: false
 *       - in: query
 *         name: include_item_count
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include item count for each category
 *         example: true
 *     responses:
 *       200:
 *         description: Menu categories retrieved successfully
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
 *                   example: "Menu categories retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MenuCategory'
 */
router.get('/categories', asyncHandler(async (req, res) => {
  const { restaurant_id, include_inactive = false, include_item_count = false } = req.query;
  
  if (!restaurant_id) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Restaurant ID is required'
    });
  }

  const result = await menuService.getCategories(restaurant_id, {
    includeInactive: include_inactive === 'true',
    includeItemCount: include_item_count === 'true'
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/categories/{categoryId}:
 *   get:
 *     summary: Get menu category with its items
 *     tags: [Menu]
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Category ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: include_inactive
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include inactive items
 *         example: false
 *     responses:
 *       200:
 *         description: Category with items retrieved successfully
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
 *                   example: "Menu items retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     category:
 *                       $ref: '#/components/schemas/MenuCategory'
 *                     items:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/MenuItem'
 *       404:
 *         description: Category not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/categories/:categoryId', asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const { include_inactive = false } = req.query;
  
  const result = await menuService.getCategoryItems(categoryId, {
    includeInactive: include_inactive === 'true'
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/categories/{categoryId}:
 *   put:
 *     summary: Update menu category
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Category ID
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
 *                 maxLength: 100
 *                 example: "Updated Category Name"
 *               description:
 *                 type: string
 *                 example: "Updated description"
 *               image_url:
 *                 type: string
 *                 maxLength: 500
 *                 example: "https://example.com/updated.jpg"
 *               display_order:
 *                 type: integer
 *                 example: 2
 *               is_featured:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Menu category updated successfully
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
 *                   example: "Menu category updated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/MenuCategory'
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
 *       404:
 *         description: Category not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/categories/:categoryId', authenticate, validateCategoryUpdate, asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const result = await menuService.updateCategory(categoryId, req.body, req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/categories/{categoryId}/toggle-status:
 *   post:
 *     summary: Toggle category active status
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Category ID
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
 *                 example: false
 *     responses:
 *       200:
 *         description: Category status toggled successfully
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
 *                   example: "Menu category deactivated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/MenuCategory'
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
 *       404:
 *         description: Category not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/categories/:categoryId/toggle-status', authenticate, asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const { is_active } = req.body;
  
  const result = await menuService.toggleCategoryStatus(categoryId, is_active);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/categories/{categoryId}:
 *   delete:
 *     summary: Delete menu category
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Category ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Menu category deleted successfully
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
 *                   example: "Menu category deleted successfully"
 *       400:
 *         description: Cannot delete category with items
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
 *       404:
 *         description: Category not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.delete('/categories/:categoryId', authenticate, asyncHandler(async (req, res) => {
  const { categoryId } = req.params;
  const result = await menuService.deleteCategory(categoryId);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items:
 *   post:
 *     summary: Create a new menu item
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - restaurant_id
 *               - category_id
 *               - name
 *               - price
 *             properties:
 *               restaurant_id:
 *                 type: string
 *                 format: uuid
 *                 example: "123e4567-e89b-12d3-a456-426614174000"
 *               category_id:
 *                 type: string
 *                 format: uuid
 *                 example: "123e4567-e89b-12d3-a456-426614174000"
 *               name:
 *                 type: string
 *                 maxLength: 255
 *                 example: "Margherita Pizza"
 *               description:
 *                 type: string
 *                 example: "Classic Italian pizza with fresh mozzarella and basil"
 *               image_url:
 *                 type: string
 *                 maxLength: 500
 *                 example: "https://example.com/pizza.jpg"
 *               price:
 *                 type: number
 *                 format: decimal
 *                 example: 12.99
 *               original_price:
 *                 type: number
 *                 format: decimal
 *                 example: 15.99
 *               discount_percentage:
 *                 type: number
 *                 format: decimal
 *                 example: 20.00
 *               is_available:
 *                 type: boolean
 *                 example: true
 *               is_featured:
 *                 type: boolean
 *                 example: false
 *               is_vegetarian:
 *                 type: boolean
 *                 example: false
 *               is_vegan:
 *                 type: boolean
 *                 example: false
 *               is_gluten_free:
 *                 type: boolean
 *                 example: false
 *               is_spicy:
 *                 type: boolean
 *                 example: false
 *               prep_time:
 *                 type: string
 *                 example: "15-20 mins"
 *               serving_size:
 *                 type: string
 *                 example: "1 serving"
 *               calories:
 *                 type: integer
 *                 example: 350
 *               allergens:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["dairy", "gluten"]
 *               dietary_info:
 *                 type: object
 *                 example: {"protein": "15g", "carbs": "40g"}
 *               display_order:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Menu item created successfully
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
 *                   example: "Menu item created successfully"
 *                 data:
 *                   $ref: '#/components/schemas/MenuItem'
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
router.post('/items', authenticate, validateItemCreation, asyncHandler(async (req, res) => {
  const result = await menuService.createMenuItem(req.body);
  res.status(201).json(result);
}));

/**
 * @swagger
 * /api/menu/full:
 *   get:
 *     summary: Get full menu for a restaurant
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: include_inactive
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Include inactive categories and items
 *         example: false
 *     responses:
 *       200:
 *         description: Full menu retrieved successfully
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
 *                   example: "Full menu retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     restaurant_id:
 *                       type: string
 *                       format: uuid
 *                     categories:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           category_id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                           items:
 *                             type: array
 *                             items:
 *                               $ref: '#/components/schemas/MenuItem'
 *                     total_categories:
 *                       type: integer
 *                       example: 5
 *                     total_items:
 *                       type: integer
 *                       example: 25
 */
router.get('/full', asyncHandler(async (req, res) => {
  const { restaurant_id, include_inactive = false } = req.query;
  
  if (!restaurant_id) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Restaurant ID is required'
    });
  }

  const result = await menuService.getFullMenu(restaurant_id, {
    includeInactive: include_inactive === 'true'
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/search:
 *   get:
 *     summary: Search menu items
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: query
 *         schema:
 *           type: string
 *         description: Search query
 *         example: "pizza"
 *       - in: query
 *         name: category_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by category ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: min_price
 *         schema:
 *           type: number
 *         description: Minimum price filter
 *         example: 10
 *       - in: query
 *         name: max_price
 *         schema:
 *           type: number
 *         description: Maximum price filter
 *         example: 20
 *       - in: query
 *         name: is_vegetarian
 *         schema:
 *           type: boolean
 *         description: Filter vegetarian items
 *         example: true
 *       - in: query
 *         name: is_vegan
 *         schema:
 *           type: boolean
 *         description: Filter vegan items
 *         example: false
 *       - in: query
 *         name: is_gluten_free
 *         schema:
 *           type: boolean
 *         description: Filter gluten-free items
 *         example: false
 *     responses:
 *       200:
 *         description: Menu items search completed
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
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MenuItem'
 */
router.get('/items/search', validateMenuSearch, asyncHandler(async (req, res) => {
  const result = await menuService.searchMenuItems(req.query.restaurant_id, req.query);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/popular:
 *   get:
 *     summary: Get popular menu items
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 20
 *           default: 10
 *         description: Number of results
 *         example: 10
 *       - in: query
 *         name: category_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by category ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Popular items retrieved successfully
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
 *                   example: "Popular items retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MenuItem'
 */
router.get('/items/popular', asyncHandler(async (req, res) => {
  const { restaurant_id, limit = 10, category_id } = req.query;
  
  if (!restaurant_id) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Restaurant ID is required'
    });
  }

  const result = await menuService.getPopularItems(restaurant_id, {
    limit: parseInt(limit),
    categoryId
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/featured:
 *   get:
 *     summary: Get featured menu items
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 20
 *           default: 10
 *         description: Number of results
 *         example: 10
 *       - in: query
 *         name: category_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by category ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Featured items retrieved successfully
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
 *                   example: "Featured items retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MenuItem'
 */
router.get('/items/featured', asyncHandler(async (req, res) => {
  const { restaurant_id, limit = 10, category_id } = req.query;
  
  if (!restaurant_id) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Restaurant ID is required'
    });
  }

  const result = await menuService.getFeaturedItems(restaurant_id, {
    limit: parseInt(limit),
    categoryId
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/dietary:
 *   get:
 *     summary: Get dietary-restricted menu items
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: vegetarian
 *         schema:
 *           type: boolean
 *         description: Filter vegetarian items
 *         example: true
 *       - in: query
 *         name: vegan
 *         schema:
 *           type: boolean
 *         description: Filter vegan items
 *         example: false
 *       - in: query
 *         name: gluten_free
 *         schema:
 *           type: boolean
 *         description: Filter gluten-free items
 *         example: false
 *     responses:
 *       200:
 *         description: Dietary items retrieved successfully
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
 *                   example: "Dietary-restricted items retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/MenuItem'
 */
router.get('/items/dietary', asyncHandler(async (req, res) => {
  const { restaurant_id, vegetarian, vegan, gluten_free } = req.query;
  
  if (!restaurant_id) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Restaurant ID is required'
    });
  }

  const dietaryOptions = {
    vegetarian: vegetarian === 'true',
    vegan: vegan === 'true',
    glutenFree: gluten_free === 'true'
  };

  const result = await menuService.getDietaryItems(restaurant_id, dietaryOptions);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/{itemId}:
 *   put:
 *     summary: Update menu item
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Item ID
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
 *                 example: "Updated Item Name"
 *               description:
 *                 type: string
 *                 example: "Updated description"
 *               image_url:
 *                 type: string
 *                 maxLength: 500
 *                 example: "https://example.com/updated.jpg"
 *               price:
 *                 type: number
 *                 format: decimal
 *                 example: 14.99
 *               original_price:
 *                 type: number
 *                 format: decimal
 *                 example: 18.99
 *               discount_percentage:
 *                 type: number
 *                 format: decimal
 *                 example: 25.00
 *               is_available:
 *                 type: boolean
 *                 example: true
 *               is_featured:
 *                 type: boolean
 *                 example: false
 *               is_vegetarian:
 *                 type: boolean
 *                 example: false
 *               is_vegan:
 *                 type: boolean
 *                 example: false
 *               is_gluten_free:
 *                 type: boolean
 *                 example: false
 *               is_spicy:
 *                 type: boolean
 *                 example: false
 *               prep_time:
 *                 type: string
 *                 example: "20-25 mins"
 *               serving_size:
 *                 type: string
 *                 example: "2 servings"
 *               calories:
 *                 type: integer
 *                 example: 420
 *               allergens:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["nuts"]
 *               dietary_info:
 *                 type: object
 *                 example: {"protein": "20g", "carbs": "50g"}
 *               display_order:
 *                 type: integer
 *                 example: 2
 *     responses:
 *       200:
 *         description: Menu item updated successfully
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
 *                   example: "Menu item updated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/MenuItem'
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
 *       404:
 *         description: Item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/items/:itemId', authenticate, validateItemUpdate, asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const result = await menuService.updateMenuItem(itemId, req.body, req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/{itemId}/toggle-availability:
 *   post:
 *     summary: Toggle item availability
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Item ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - is_available
 *             properties:
 *               is_available:
 *                 type: boolean
 *                 description: Availability status
 *                 example: false
 *     responses:
 *       200:
 *         description: Item availability toggled successfully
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
 *                   example: "Menu item made unavailable successfully"
 *                 data:
 *                   $ref: '#/components/schemas/MenuItem'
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
 *       404:
 *         description: Item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/items/:itemId/toggle-availability', authenticate, asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const { is_available } = req.body;
  
  const result = await menuService.toggleItemAvailability(itemId, is_available);
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/items/{itemId}:
 *   delete:
 *     summary: Delete menu item
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: itemId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Item ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: permanent
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Permanent deletion flag
 *         example: false
 *     responses:
 *       200:
 *         description: Menu item deleted successfully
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
 *                   example: "Menu item deleted"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.delete('/items/:itemId', authenticate, asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const { permanent = false } = req.query;
  
  const result = await menuService.deleteMenuItem(itemId, permanent === 'true');
  res.json(result);
}));

/**
 * @swagger
 * /api/menu/statistics:
 *   get:
 *     summary: Get menu statistics
 *     tags: [Menu]
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Menu statistics retrieved successfully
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
 *                   example: "Menu statistics retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     total_categories:
 *                       type: integer
 *                       example: 5
 *                     active_categories:
 *                       type: integer
 *                       example: 4
 *                     total_items:
 *                       type: integer
 *                       example: 25
 *                     featured_items:
 *                       type: integer
 *                       example: 3
 *                     vegetarian_items:
 *                       type: integer
 *                       example: 8
 *                     vegan_items:
 *                       type: integer
 *                       example: 3
 *                     price_range:
 *                       type: object
 *                       properties:
 *                         min:
 *                           type: number
 *                           example: 8.99
 *                         max:
 *                           type: number
 *                           example: 24.99
 *                         average:
 *                           type: number
 *                           example: 15.50
 */
router.get('/statistics', asyncHandler(async (req, res) => {
  const { restaurant_id } = req.query;
  
  if (!restaurant_id) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Restaurant ID is required'
    });
  }

  const result = await menuService.getMenuStatistics(restaurant_id);
  res.json(result);
}));

module.exports = router;
