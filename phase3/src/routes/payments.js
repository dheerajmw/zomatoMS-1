const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const PaymentService = require('../services/paymentService');
const {
  validatePaymentIntent,
  validatePaymentConfirmation,
  validateRefund,
  validatePaymentSearch
} = require('../middleware/paymentValidation');

const router = express.Router();
const paymentService = new PaymentService();

/**
 * @swagger
 * components:
 *   schemas:
 *     Payment:
 *       type: object
 *       required:
 *         - payment_id
 *         - order_id
 *         - customer_id
 *         - payment_method
 *         - amount
 *         - status
 *       properties:
 *         payment_id:
 *           type: string
 *           format: uuid
 *         order_id:
 *           type: string
 *           format: uuid
 *         customer_id:
 *           type: string
 *           format: uuid
 *         payment_method:
 *           type: string
 *           enum: [stripe, paypal, razorpay, cod]
 *           example: "stripe"
 *         payment_gateway:
 *           type: string
 *           example: "stripe"
 *         transaction_id:
 *           type: string
 *           example: "txn_123456789"
 *         payment_intent_id:
 *           type: string
 *           example: "pi_123456789"
 *         charge_id:
 *           type: string
 *           example: "ch_123456789"
 *         amount:
 *           type: number
 *           format: decimal
 *           example: 55.82
 *         currency:
 *           type: string
 *           example: "USD"
 *         fee_amount:
 *           type: number
 *           format: decimal
 *           example: 2.23
 *         net_amount:
 *           type: number
 *           format: decimal
 *           example: 53.59
 *         status:
 *           type: string
 *           enum: [pending, processing, succeeded, failed, cancelled, refunded, partially_refunded]
 *           example: "succeeded"
 *         card_type:
 *           type: string
 *           example: "visa"
 *         card_last_four:
 *           type: string
 *           example: "4242"
 *         card_brand:
 *           type: string
 *           example: "visa"
 *         wallet_type:
 *           type: string
 *           example: "apple_pay"
 *         upi_id:
 *           type: string
 *           example: "user@upi"
 *         authorized_at:
 *           type: string
 *           format: date-time
 *         captured_at:
 *           type: string
 *           format: date-time
 *         failed_at:
 *           type: string
 *           format: date-time
 *         refunded_at:
 *           type: string
 *           format: date-time
 *         refunded_amount:
 *           type: number
 *           format: decimal
 *           example: 55.82
 *         refund_reason:
 *           type: string
 *           example: "Order cancelled"
 *         refund_id:
 *           type: string
 *           example: "re_123456789"
 *         is_high_risk:
 *           type: boolean
 *           example: false
 *         risk_score:
 *           type: string
 *           example: "low"
 *         ip_address:
 *           type: string
 *           example: "192.168.1.1"
 *         user_agent:
 *           type: string
 *           example: "Mozilla/5.0..."
 *         created_at:
 *           type: string
 *           format: date-time
 *         updated_at:
 *           type: string
 *           format: date-time
 *
 *     PaymentIntent:
 *       type: object
 *       properties:
 *         payment_id:
 *           type: string
 *           format: uuid
 *         payment_intent:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *               example: "pi_123456789"
 *             client_secret:
 *               type: string
 *               example: "pi_123456789_secret_abcdef"
 *             amount:
 *               type: number
 *               example: 55.82
 *             currency:
 *               type: string
 *               example: "usd"
 *             approval_url:
 *               type: string
 *               example: "https://www.sandbox.paypal.com/..."
 *             razorpay_order_id:
 *               type: string
 *               example: "order_123456789"
 */

/**
 * @swagger
 * /api/payments/intent:
 *   post:
 *     summary: Create payment intent
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - order_id
 *               - payment_method
 *             properties:
 *               order_id:
 *                 type: string
 *                 format: uuid
 *                 example: "123e4567-e89b-12d3-a456-426614174000"
 *               payment_method:
 *                 type: string
 *                 enum: [stripe, paypal, razorpay, cod]
 *                 example: "stripe"
 *               customer_email:
 *                 type: string
 *                 format: email
 *                 example: "customer@example.com"
 *               ip_address:
 *                 type: string
 *                 example: "192.168.1.1"
 *               user_agent:
 *                 type: string
 *                 example: "Mozilla/5.0..."
 *               metadata:
 *                 type: object
 *                 example: {"source": "web"}
 *     responses:
 *       201:
 *         description: Payment intent created successfully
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
 *                   example: "Payment intent created successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     payment:
 *                       $ref: '#/components/schemas/Payment'
 *                     payment_intent:
 *                       $ref: '#/components/schemas/PaymentIntent'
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
router.post('/intent', authenticate, validatePaymentIntent, asyncHandler(async (req, res) => {
  const { order_id, payment_method } = req.body;
  
  const result = await paymentService.createPaymentIntent(
    order_id,
    payment_method,
    {
      customer_email: req.user.email,
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
      metadata: req.body.metadata
    }
  );
  
  res.status(201).json(result);
}));

/**
 * @swagger
 * /api/payments/confirm:
 *   post:
 *     summary: Confirm payment
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - payment_intent_id
 *             properties:
 *               payment_intent_id:
 *                 type: string
 *                 example: "pi_123456789"
 *               payment_method:
 *                 type: string
 *                 enum: [stripe, paypal, razorpay, cod]
 *                 example: "stripe"
 *               payment_id:
 *                 type: string
 *                 example: "PAY-123456789"
 *               payer_id:
 *                 type: string
 *                 example: "payer_123456789"
 *               razorpay_payment_id:
 *                 type: string
 *                 example: "pay_123456789"
 *               razorpay_order_id:
 *                 type: string
 *                 example: "order_123456789"
 *               razorpay_signature:
 *                 type: string
 *                 example: "abcdef123456789"
 *     responses:
 *       200:
 *         description: Payment confirmed successfully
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
 *                   example: "Payment confirmed successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Payment'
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
 *         description: Payment not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/confirm', authenticate, validatePaymentConfirmation, asyncHandler(async (req, res) => {
  const { payment_intent_id } = req.body;
  
  const result = await paymentService.confirmPayment(payment_intent_id, req.body);
  res.json(result);
}));

/**
 * @swagger
 * /api/payments/{paymentId}/refund:
 *   post:
 *     summary: Process payment refund
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: paymentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Payment ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refund_amount
 *               - reason
 *             properties:
 *               refund_amount:
 *                 type: number
 *                 format: decimal
 *                 example: 55.82
 *               reason:
 *                 type: string
 *                 example: "Order cancelled by customer"
 *     responses:
 *       200:
 *         description: Refund processed successfully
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
 *                   example: "Refund processed successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Payment'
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
 *         description: Payment not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/:paymentId/refund', authenticate, validateRefund, asyncHandler(async (req, res) => {
  const { paymentId } = req.params;
  const { refund_amount, reason } = req.body;
  
  const result = await paymentService.processRefund(paymentId, refund_amount, reason);
  res.json(result);
}));

/**
 * @swagger
 * /api/payments/{paymentId}:
 *   get:
 *     summary: Get payment details
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: paymentId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Payment ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *     responses:
 *       200:
 *         description: Payment details retrieved successfully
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
 *                   example: "Payment details retrieved successfully"
 *                 data:
 *                   $ref: '#/components/schemas/Payment'
 *       404:
 *         description: Payment not found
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
router.get('/:paymentId', authenticate, asyncHandler(async (req, res) => {
  const { paymentId } = req.params;
  
  const payment = await paymentService.paymentModel.findById(paymentId);
  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Payment not found'
    });
  }

  // Verify ownership (customer or admin)
  if (payment.customer_id !== req.user.user_id && req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Unauthorized access to payment'
    });
  }

  res.json({
    success: true,
    message: 'Payment details retrieved successfully',
    data: payment
  });
}));

/**
 * @swagger
 * /api/payments/order/{orderId}:
 *   get:
 *     summary: Get payments for an order
 *     tags: [Payments]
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
 *         description: Order payments retrieved successfully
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
 *                   example: "Order payments retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Payment'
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
router.get('/order/:orderId', authenticate, asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  
  const payments = await paymentService.paymentModel.findByOrderId(orderId);
  
  // Verify ownership for each payment
  const hasAccess = payments.every(payment => 
    payment.customer_id === req.user.user_id || req.user.role === 'admin'
  );

  if (!hasAccess && payments.length > 0) {
    return res.status(403).json({
      success: false,
      message: 'Unauthorized access to order payments'
    });
  }

  res.json({
    success: true,
    message: 'Order payments retrieved successfully',
    data: payments
  });
}));

/**
 * @swagger
 * /api/payments/customer:
 *   get:
 *     summary: Get customer payments
 *     tags: [Payments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, processing, succeeded, failed, cancelled, refunded, partially_refunded]
 *         description: Filter by status
 *         example: "succeeded"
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
 *           enum: [created_at, updated_at, amount, status]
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
 *         description: Customer payments retrieved successfully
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
 *                   example: "Customer payments retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Payment'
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

  const payments = await paymentService.paymentModel.findByCustomerId(req.user.user_id, options);
  
  res.json({
    success: true,
    message: 'Customer payments retrieved successfully',
    data: payments
  });
}));

/**
 * @swagger
 * /api/payments/methods:
 *   get:
 *     summary: Get available payment methods
 *     tags: [Payments]
 *     responses:
 *       200:
 *         description: Payment methods retrieved successfully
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
 *                   example: "Payment methods retrieved successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         example: "stripe"
 *                       name:
 *                         type: string
 *                         example: "Credit/Debit Card"
 *                       description:
 *                         type: string
 *                         example: "Pay with Visa, Mastercard, or other cards"
 *                       enabled:
 *                         type: boolean
 *                         example: true
 */
router.get('/methods', asyncHandler(async (req, res) => {
  const methods = paymentService.getPaymentMethods();
  
  res.json({
    success: true,
    message: 'Payment methods retrieved successfully',
    data: methods
  });
}));

/**
 * @swagger
 * /api/payments/webhook/{gateway}:
 *   post:
 *     summary: Handle payment webhook
 *     tags: [Payments]
 *     parameters:
 *       - in: path
 *         name: gateway
 *         required: true
 *         schema:
 *           type: string
 *           enum: [stripe, paypal, razorpay]
 *         description: Payment gateway
 *         example: "stripe"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Webhook event data (varies by gateway)
 *     responses:
 *       200:
 *         description: Webhook processed successfully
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
 *                   example: "Webhook processed successfully"
 *                 event_type:
 *                   type: string
 *                   example: "payment_intent.succeeded"
 *       400:
 *         description: Invalid webhook data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/webhook/:gateway', asyncHandler(async (req, res) => {
  const { gateway } = req.params;
  
  // Verify webhook signature for Stripe
  if (gateway === 'stripe') {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const sig = req.headers['stripe-signature'];
    
    try {
      const event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
      
      const result = await paymentService.handleWebhook(gateway, event);
      return res.json(result);
    } catch (err) {
      logger.error('Stripe webhook signature verification failed:', err);
      return res.status(400).json({
        success: false,
        message: 'Invalid webhook signature'
      });
    }
  }
  
  // Handle other gateways
  const result = await paymentService.handleWebhook(gateway, req.body);
  res.json(result);
}));

/**
 * @swagger
 * /api/payments/search:
 *   get:
 *     summary: Search payments
 *     tags: [Payments]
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
 *         name: order_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by order ID
 *         example: "123e4567-e89b-12d3-a456-426614174000"
 *       - in: query
 *         name: status
 *         schema:
 *           type: array
 *           items:
 *             type: string
 *             enum: [pending, processing, succeeded, failed, cancelled, refunded, partially_refunded]
 *         description: Filter by status(es)
 *         example: ["succeeded", "failed"]
 *       - in: query
 *         name: payment_method
 *         schema:
 *           type: string
 *           enum: [stripe, paypal, razorpay, cod]
 *         description: Filter by payment method
 *         example: "stripe"
 *       - in: query
 *         name: transaction_id
 *         schema:
 *           type: string
 *         description: Search by transaction ID
 *         example: "txn_123456789"
 *       - in: query
 *         name: date_from
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter payments from date
 *         example: "2024-01-01"
 *       - in: query
 *         name: date_to
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter payments to date
 *         example: "2024-01-31"
 *       - in: query
 *         name: min_amount
 *         schema:
 *           type: number
 *         description: Minimum payment amount
 *         example: 10
 *       - in: query
 *         name: max_amount
 *         schema:
 *           type: number
 *         description: Maximum payment amount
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
 *         description: Payments search completed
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
 *                   example: "Payments search completed"
 *                 data:
 *                   type: object
 *                   properties:
 *                     payments:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Payment'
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
router.get('/search', authenticate, validatePaymentSearch, asyncHandler(async (req, res) => {
  const searchParams = {
    ...req.query,
    page: parseInt(req.query.page) || 1,
    limit: parseInt(req.query.limit) || 20
  };

  // Parse array parameters
  if (req.query.status && typeof req.query.status === 'string') {
    searchParams.status = req.query.status.split(',');
  }

  const result = await paymentService.paymentModel.search(searchParams);
  res.json({
    success: true,
    message: 'Payments search completed',
    data: result
  });
}));

/**
 * @swagger
 * /api/payments/statistics:
 *   get:
 *     summary: Get payment statistics
 *     tags: [Payments]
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
 *         name: date_from
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter payments from date
 *         example: "2024-01-01"
 *       - in: query
 *         name: date_to
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter payments to date
 *         example: "2024-01-31"
 *       - in: query
 *         name: payment_method
 *         schema:
 *           type: string
 *           enum: [stripe, paypal, razorpay, cod]
 *         description: Filter by payment method
 *         example: "stripe"
 *     responses:
 *       200:
 *         description: Payment statistics retrieved successfully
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
 *                   example: "Payment statistics retrieved successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     total_payments:
 *                       type: integer
 *                       example: 150
 *                     total_amount:
 *                       type: number
 *                       format: decimal
 *                       example: 2500.50
 *                     total_net_amount:
 *                       type: number
 *                       format: decimal
 *                       example: 2475.00
 *                     total_fees:
 *                       type: number
 *                       format: decimal
 *                       example: 25.50
 *                     average_amount:
 *                       type: number
 *                       format: decimal
 *                       example: 16.67
 *                     successful_payments:
 *                       type: integer
 *                       example: 120
 *                     failed_payments:
 *                       type: integer
 *                       example: 5
 *                     refunded_payments:
 *                       type: integer
 *                       example: 3
 *                     success_rate:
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
 *                     method_breakdown:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           payment_method:
 *                             type: string
 *                           count:
 *                             type: integer
 *                     method_performance:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           payment_method:
 *                             type: string
 *                           total_transactions:
 *                             type: integer
 *                           successful_transactions:
 *                             type: integer
 *                           success_rate:
 *                             type: string
 *                           total_amount:
 *                             type: number
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/statistics', authenticate, asyncHandler(async (req, res) => {
  const filters = {
    customer_id: req.query.customer_id,
    restaurant_id: req.query.restaurant_id,
    date_from: req.query.date_from,
    date_to: req.query.date_to,
    payment_method: req.query.payment_method
  };

  const result = await paymentService.getPaymentStatistics(filters);
  res.json(result);
}));

module.exports = router;
