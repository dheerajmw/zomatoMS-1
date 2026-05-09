const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const OrderService = require('../services/orderService');
const {
  validateOrderCreation,
  validateOrderUpdate,
  validateOrderCancellation,
  validateOrderSearch,
  validateOrderItemUpdate
} = require('../middleware/orderValidation');

const router = express.Router();
const orderService = new OrderService();

/**
 * @swagger
 * components:
 *   schemas:
 *     Order:
 *       type: object
 *       required:
 *         - order_id
 *         - customer_id
 *         - restaurant_id
 *         - order_number
 *         - status
 *         - total_amount
 *       properties:
 *         order_id:
 *           type: string
 *           format: uuid
 *         customer_id:
 *           type: string
 *           format: uuid
 *         restaurant_id:
 *           type: string
 *           format: uuid
 *         order_number:
 *           type: string
 *           example: "ORD-ABC123-XYZ789"
 *         status:
 *           type: string
 *           enum: [pending, confirmed, preparing, ready_for_pickup, out_for_delivery, delivered, cancelled, refunded]
 *           example: "confirmed"
 *         payment_status:
 *           type: string
 *           enum: [pending, processing, completed, failed, refunded, partially_refunded]
 *           example: "completed"
 *         order_type:
 *           type: string
 *           enum: [delivery, pickup, dine_in]
 *           example: "delivery"
 *         subtotal:
 *           type: number
 *           format: decimal
 *           example: 45.99
 *         delivery_charge:
 *           type: number
 *           format: decimal
 *           example: 5.00
 *         service_fee:
 *           type: number
 *           format: decimal
 *           example: 1.15
 *         tax_amount:
 *           type: number
 *           format: decimal
 *           example: 3.68
 *         discount_amount:
 *           type: number
 *           format: decimal
 *           example: 0.00
 *         total_amount:
 *           type: number
 *           format: decimal
 *           example: 55.82
 *         delivery_address_line_1:
 *           type: string
 *           example: "123 Main Street"
 *         delivery_city:
 *           type: string
 *           example: "New York"
 *         delivery_state:
 *           type: string
 *           example: "NY"
 *         delivery_postal_code:
 *           type: string
 *           example: "10001"
 *         delivery_latitude:
 *           type: number
 *           format: decimal
 *           example: 40.7128
 *         delivery_longitude:
 *           type: number
 *           format: decimal
 *           example: -74.0060
 *         delivery_instructions:
 *           type: string
 *           example: "Ring doorbell when you arrive"
 *         contact_phone:
 *           type: string
 *           example: "+1234567890"
 *         scheduled_delivery_time:
 *           type: string
 *           format: date-time
 *         estimated_delivery_time:
 *           type: string
 *           format: date-time
 *         actual_delivery_time:
 *           type: string
 *           format: date-time
 *         payment_method:
 *           type: string
 *           example: "stripe"
 *         payment_intent_id:
 *           type: string
 *         customer_notes:
 *           type: string
 *           example: "Extra napkins please"
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 *
 *     OrderItem:
 *       type: object
 *       required:
 *         - order_item_id
 *         - order_id
 *         - menu_item_id
 *         - item_name
 *         - quantity
 *         - unit_price
 *         - total_price
 *       properties:
 *         order_item_id:
 *           type: string
 *           format: uuid
 *         order_id:
 *           type: string
 *           format: uuid
 *         menu_item_id:
 *           type: string
 *           format: uuid
 *         item_name:
 *           type: string
 *           example: "Margherita Pizza"
 *         item_description:
 *           type: string
 *           example: "Classic Italian pizza with fresh mozzarella"
 *         item_image_url:
 *           type: string
 *           example: "https://example.com/pizza.jpg"
 *         item_price:
 *           type: number
 *           format: decimal
 *           example: 12.99
 *         category_name:
 *           type: string
 *           example: "Pizza"
 *         quantity:
 *           type: integer
 *           example: 2
 *         unit_price:
 *           type: number
 *           format: decimal
 *           example: 12.99
 *         total_price:
 *           type: number
 *           format: decimal
 *           example: 25.98
 *         customizations:
 *           type: array
 *           items:
 *             type: object
 *           example: [{"type": "extra_cheese", "price": 2.00}]
 *         modifications:
 *           type: array
 *           items:
 *             type: object
 *           example: [{"type": "no_onions"}]
 *         special_instructions:
 *           type: string
 *           example: "No onions please"
 *         status:
 *           type: string
 *           enum: [ordered, confirmed, preparing, ready, served, cancelled]
 *           example: "confirmed"
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/orders:
 *   post:
 *     summary: Create a new order
 *     tags: [Orders]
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
 *               - order_type
 *               - items
 *             properties:
 *               restaurant_id:
 *                 type: string
 *                 format: uuid
 *                 example: "123e4567-e89b-12d3-a456-426614174000"
 *               order_type:
 *                 type: string
 *                 enum: [delivery, pickup, dine_in]
 *                 example: "delivery"
 *               delivery_address_line_1:
 *                 type: string
 *                 example: "123 Main Street"
 *               delivery_city:
 *                 type: string
 *                 example: "New York"
 *               delivery_state:
 *                 type: string
 *                 example: "NY"
 *               delivery_postal_code:
 *                 type: string
 *                 example: "10001"
 *               delivery_latitude:
 *                 type: number
 *                 format: decimal
 *                 example: 40.7128
 *               delivery_longitude:
 *                 type: number
 *                 format: decimal
 *                 example: -74.0060
 *               delivery_instructions:
 *                 type: string
 *                 example: "Ring doorbell when you arrive"
 *               contact_phone:
 *                 type: string
 *                 example: "+1234567890"
 *               scheduled_delivery_time:
 *                 type: string
 *                 format: date-time
 *               payment_method:
 *                 type: string
 *                 enum: [stripe, paypal, razorpay, cod]
 *                 example: "stripe"
 *               customer_notes:
 *                 type: string
 *                 example: "Extra napkins please"
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - menu_item_id
 *                     - name
 *                     - price
 *                     - quantity
 *                   properties:
 *                     menu_item_id:
 *                       type: string
 *                       format: uuid
 *                       example: "123e4567-e89b-12d3-a456-426614174000"
 *                     name:
 *                       type: string
 *                       example: "Margherita Pizza"
 *                     description:
 *                       type: string
 *                       example: "Classic Italian pizza"
 *                     image_url:
 *                       type: string
 *                       example: "https://example.com/pizza.jpg"
 *                     price:
 *                       type: number
 *                       format: decimal
 *                       example: 12.99
 *                     quantity:
 *                       type: integer
 *                       example: 2
 *                     category_name:
 *                       type: string
 *                       example: "Pizza"
 *                     customizations:
 *                       type: array
 *                       items:
 *                         type: object
 *                       example: [{"type": "extra_cheese", "price": 2.00}]
 *                     modifications:
 *                       type: array
 *                       items:
 *                         type: object
 *                       example: [{"type": "no_onions"}]
 *                     special_instructions:
 *                       type: string
 *                       example: "No onions please"
 *     responses:
 *       201:
 *         description: Order created successfully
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
 *                   example: "Order created successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *                     items:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/OrderItem'
 *                     estimated_delivery_time:
 *                       type: string
 *                       format: date-time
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
router.post('/', authenticate, validateOrderCreation, asyncHandler(async (req, res) => {
  const orderData = {
    ...req.body,
    customer_id: req.user.user_id
  };

  const result = await orderService.createOrder(orderData, req.body.items);
  res.status(201).json(result);
}));

/**
 * @swagger
 * /api/orders/{orderId}:
 *   get:
 *     summary: Get order details
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Order details retrieved successfully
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
 *                   example: "Order details retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     order:
 *                       $ref: '#/components/schemas/Order'
 *                     items:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/OrderItem'
 *                     payments:
 *                       type: array
 *                       items:
 *                         type: object
 *                     timeline:
 *                       type: array
 *                       items:
 *                         type: object
 *       404:
 *         description: Order not found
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
router.get('/:orderId', authenticate, asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const result = await orderService.getOrderDetails(orderId, req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/{orderId}/status:
 *   put:
 *     summary: Update order status
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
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
 *                 enum: [confirmed, preparing, ready_for_pickup, out_for_delivery, delivered]
 *                 example: "confirmed"
 *               notes:
 *                 type: string
 *                 example: "Order confirmed and started preparation"
 *     responses:
 *       200:
 *         description: Order status updated successfully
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
 *                   example: "Order status updated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Order'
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
 *         description: Order not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/:orderId/status', authenticate, validateOrderUpdate, asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const { status, notes } = req.body;
  
  const result = await orderService.updateOrderStatus(orderId, status, {
    changed_by: req.user.role,
    notes,
    changed_by_id: req.user.user_id
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/{orderId}/cancel:
 *   post:
 *     summary: Cancel order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - reason
 *             properties:
 *               reason:
 *                 type: string
 *                 example: "Changed my mind"
 *               refund_amount:
 *                 type: number
 *                 format: decimal
 *                 example: 55.82
 *     responses:
 *       200:
 *         description: Order cancelled successfully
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
 *                   example: "Order cancelled successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Order'
 *       400:
 *         description: Cannot cancel order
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
 *         description: Order not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/:orderId/cancel', authenticate, validateOrderCancellation, asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  const result = await orderService.cancelOrder(orderId, req.body, req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/customer:
 *   get:
 *     summary: Get customer orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, preparing, ready_for_pickup, out_for_delivery, delivered, cancelled]
 *         description: Filter by status
 *         example: "delivered"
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
 *           maximum: 50
 *           default: 20
 *         description: Number of results per page
 *         example: 20
 *       - in: query
 *         name: sort_by
 *         schema:
 *           type: string
 *           enum: [created_at, updated_at, total_amount, status]
 *           default: created_at
 *         description: Sort field
 *         example: created_at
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
 *         description: Customer orders retrieved successfully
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
 *                   example: "Customer orders retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       order:
 *                         $ref: '#/components/schemas/Order'
 *                       items_count:
 *                         type: integer
 *                         example: 3
 *                       items_status:
 *                         type: object
 *                         example: {"confirmed": 2, "preparing": 1}
 *                       payments_count:
 *                         type: integer
 *                         example: 1
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/customer', authenticate, asyncHandler(async (req, res) => {
  const options = {
    status: req.query.status,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20,
    sortBy: req.query.sort_by || 'created_at',
    sortOrder: req.query.sort_order || 'desc'
  };

  const result = await orderService.getCustomerOrders(req.user.user_id, options);
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/customer/active:
 *   get:
 *     summary: Get active customer orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Active orders retrieved successfully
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
 *                   example: "Active orders retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       order:
 *                         $ref: '#/components/schemas/Order'
 *                       items:
 *                         type: array
 *                         items:
 *                           $ref: '#/components/schemas/OrderItem'
 *                       timeline:
 *                         type: array
 *                         items:
 *                           type: object
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/customer/active', authenticate, asyncHandler(async (req, res) => {
  const result = await orderService.getActiveOrders(req.user.user_id);
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/restaurant/{restaurantId}:
 *   get:
 *     summary: Get restaurant orders
 *     tags: [Orders]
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
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, preparing, ready_for_pickup, out_for_delivery, delivered, cancelled]
 *         description: Filter by status
 *         example: "confirmed"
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
 *           maximum: 50
 *           default: 20
 *         description: Number of results per page
 *         example: 20
 *     responses:
 *       200:
 *         description: Restaurant orders retrieved successfully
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
 *                   example: "Restaurant orders retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       order:
 *                         $ref: '#/components/schemas/Order'
 *                       items:
 *                         type: array
 *                         items:
 *                           $ref: '#/components/schemas/OrderItem'
 *                       items_count:
 *                         type: integer
 *                         example: 3
 *                       items_status:
 *                         type: object
 *                         example: {"confirmed": 2, "preparing": 1}
 *                       preparation_estimate:
 *                         type: object
 *                         properties:
 *                           estimated_minutes:
 *                             type: number
 *                             example: 25
 *       401:
 *         description: Unauthorized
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
router.get('/restaurant/:restaurantId', authenticate, asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const options = {
    status: req.query.status,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  const result = await orderService.getRestaurantOrders(restaurantId, options);
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/restaurant/{restaurantId}/pending:
 *   get:
 *     summary: Get pending restaurant orders
 *     tags: [Orders]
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
 *         description: Pending orders retrieved successfully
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
 *                   example: "Pending orders retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       order:
 *                         $ref: '#/components/schemas/Order'
 *                       items:
 *                         type: array
 *                         items:
 *                           $ref: '#/components/schemas/OrderItem'
 *                       preparation_estimate:
 *                         type: object
 *                         properties:
 *                           estimated_minutes:
 *                             type: number
 *                             example: 25
 *                       items_ready:
 *                         type: boolean
 *                         example: false
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/restaurant/:restaurantId/pending', authenticate, asyncHandler(async (req, res) => {
  const { restaurantId } = req.params;
  const result = await orderService.getPendingOrders(restaurantId);
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/items/{orderItemId}/status:
 *   put:
 *     summary: Update order item status
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderItemId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order item ID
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
 *                 enum: [confirmed, preparing, ready, cancelled]
 *                 example: "preparing"
 *               notes:
 *                 type: string
 *                 example: "Started preparing this item"
 *     responses:
 *       200:
 *         description: Order item status updated successfully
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
 *                   example: "Order item status updated successfully"
 *                 data:
 *                   $ref: '#/components/schemas/OrderItem'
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
 *         description: Order item not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/items/:orderItemId/status', authenticate, validateOrderItemUpdate, asyncHandler(async (req, res) => {
  const { orderItemId } = req.params;
  const { status, notes } = req.body;
  
  const result = await orderService.updateOrderItemStatus(orderItemId, status, {
    changed_by: req.user.role,
    notes,
    changed_by_id: req.user.user_id
  });
  
  res.json(result);
}));

/**
 * @swagger
 * /api/orders/search:
 *   get:
 *     summary: Search orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: customer_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by customer ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: restaurant_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: status
 *         schema:
 *           type: array
 *           items:
 *             type: string
 *             enum: [pending, confirmed, preparing, ready_for_pickup, out_for_delivery, delivered, cancelled]
 *         description: Filter by status(es)
 *         example: ["confirmed", "preparing"]
 *       - in: query
 *         name: order_number
 *         schema:
 *           type: string
 *         description: Search by order number
 *         example: "ORD-ABC123"
 *       - in: query
 *         name: date_from
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter orders from date
 *         example: "2024-01-01"
 *       - in: query
 *         name: date_to
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter orders to date
 *         example: "2024-01-31"
 *       - in: query
 *         name: min_amount
 *         schema:
 *           type: number
 *         description: Minimum order amount
 *         example: 10
 *       - in: query
 *         name: max_amount
 *         schema:
 *           type: number
 *         description: Maximum order amount
 *         example: 100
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
 *         description: Orders search completed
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
 *                   example: "Orders search completed"
 *                 data:
 *                   type: object
 *                   properties:
 *                     orders:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Order'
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
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/search', authenticate, validateOrderSearch, asyncHandler(async (req, res) => {
  const searchParams = {
    ...req.query,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  // Parse array parameters
  if (req.query.status && typeof req.query.status === 'string') {
    searchParams.status = req.query.status.split(',');
  }

  const result = await orderService.orderModel.search(searchParams);
  res.json({
    success: true,
    message: 'Orders search completed',
    data: result
  });
}));

/**
 * @swagger
 * /api/orders/statistics:
 *   get:
 *     summary: Get order statistics
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: restaurant_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by restaurant ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: customer_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by customer ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: date_from
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter orders from date
 *         example: "2024-01-01"
 *       - in: query
 *         name: date_to
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter orders to date
 *         example: "2024-01-31"
 *     responses:
 *       200:
 *         description: Order statistics retrieved successfully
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
 *                   example: "Order statistics retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     total_orders:
 *                       type: integer
 *                       example: 150
 *                     total_revenue:
 *                       type: number
 *                       format: decimal
 *                       example: 2500.50
 *                     average_order_value:
 *                       type: number
 *                       format: decimal
 *                       example: 16.67
 *                     delivered_orders:
 *                       type: integer
 *                       example: 120
 *                     cancelled_orders:
 *                       type: integer
 *                       example: 10
 *                     completion_rate:
 *                       type: string
 *                       example: "80.00"
 *                     status_breakdown:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           status:
 *                             type: string
 *                           count:
 *                             type: integer
 *                     payment_breakdown:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           payment_status:
 *                             type: string
 *                           count:
 *                             type: integer
 *                     items:
 *                       type: object
 *                       properties:
 *                         total_items:
 *                           type: integer
 *                         total_quantity:
 *                           type: integer
 *                         total_revenue:
 *                           type: number
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/statistics', authenticate, asyncHandler(async (req, res) => {
  const filters = {
    restaurant_id: req.query.restaurant_id,
    customer_id: req.query.customer_id,
    date_from: req.query.date_from,
    date_to: req.query.date_to
  };

  const result = await orderService.getOrderStatistics(filters);
  res.json(result);
}));

module.exports = router;
