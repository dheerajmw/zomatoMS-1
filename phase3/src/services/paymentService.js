const Payment = require('../models/Payment');
const Order = require('../models/Order');
const logger = require('../utils/logger');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const paypal = require('paypal-rest-sdk');
const Razorpay = require('razorpay');

class PaymentService {
  constructor() {
    this.paymentModel = new Payment();
    this.orderModel = new Order();
    
    // Initialize PayPal SDK
    paypal.configure({
      'mode': process.env.PAYPAL_SANDBOX === 'true' ? 'sandbox' : 'live',
      'client_id': process.env.PAYPAL_CLIENT_ID,
      'client_secret': process.env.PAYPAL_CLIENT_SECRET
    });

    // Initialize Razorpay
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      this.razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
      });
    }
  }

  /**
   * Create payment intent
   * @param {string} orderId - Order ID
   * @param {string} paymentMethod - Payment method (stripe, paypal, razorpay)
   * @param {Object} paymentData - Payment data
   * @returns {Promise<Object>} Payment intent
   */
  async createPaymentIntent(orderId, paymentMethod, paymentData = {}) {
    try {
      const order = await this.orderModel.findById(orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      if (order.payment_status !== 'pending') {
        throw new Error('Order already has payment processing');
      }

      let paymentIntent;

      switch (paymentMethod) {
        case 'stripe':
          paymentIntent = await this.createStripePaymentIntent(order, paymentData);
          break;
        case 'paypal':
          paymentIntent = await this.createPayPalPayment(order, paymentData);
          break;
        case 'razorpay':
          paymentIntent = await this.createRazorpayOrder(order, paymentData);
          break;
        case 'cod':
          paymentIntent = await this.createCashOnDeliveryPayment(order);
          break;
        default:
          throw new Error('Unsupported payment method');
      }

      // Create payment record
      const paymentRecord = await this.paymentModel.create({
        order_id: orderId,
        customer_id: order.customer_id,
        payment_method: paymentMethod,
        payment_gateway: paymentMethod,
        transaction_id: paymentIntent.id || paymentIntent.order_id,
        payment_intent_id: paymentIntent.id || paymentIntent.razorpay_order_id,
        amount: order.total_amount,
        net_amount: order.total_amount,
        gateway_response: paymentIntent,
        ip_address: paymentData.ip_address,
        user_agent: paymentData.user_agent,
        payment_metadata: paymentData.metadata || {}
      });

      logger.info('Payment intent created', {
        order_id: orderId,
        payment_method: paymentMethod,
        payment_id: paymentRecord.payment_id,
        amount: order.total_amount
      });

      return {
        success: true,
        message: 'Payment intent created successfully',
        data: {
          payment: paymentRecord,
          payment_intent: paymentIntent
        }
      };
    } catch (error) {
      logger.error('Payment intent creation failed:', error);
      throw error;
    }
  }

  /**
   * Confirm payment
   * @param {string} paymentIntentId - Payment intent ID
   * @param {Object} confirmationData - Confirmation data
   * @returns {Promise<Object>} Confirmed payment
   */
  async confirmPayment(paymentIntentId, confirmationData = {}) {
    try {
      const payment = await this.paymentModel.findByPaymentIntentId(paymentIntentId);
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'pending') {
        throw new Error('Payment already processed');
      }

      let confirmedPayment;

      switch (payment.payment_method) {
        case 'stripe':
          confirmedPayment = await this.confirmStripePayment(payment, confirmationData);
          break;
        case 'paypal':
          confirmedPayment = await this.confirmPayPalPayment(payment, confirmationData);
          break;
        case 'razorpay':
          confirmedPayment = await this.confirmRazorpayPayment(payment, confirmationData);
          break;
        case 'cod':
          confirmedPayment = await this.confirmCashOnDeliveryPayment(payment);
          break;
        default:
          throw new Error('Unsupported payment method for confirmation');
      }

      // Update payment status
      const updatedPayment = await this.paymentModel.updateStatus(
        payment.payment_id,
        'succeeded',
        {
          charge_id: confirmedPayment.charge_id,
          transaction_id: confirmedPayment.transaction_id,
          amount: confirmedPayment.amount
        }
      );

      // Update order payment status
      await this.orderModel.updatePaymentStatus(payment.order_id, 'completed', {
        amount: confirmedPayment.amount,
        transaction_id: confirmedPayment.transaction_id,
        payment_intent_id: paymentIntentId
      });

      // Update order status to confirmed
      await this.orderModel.updateStatus(payment.order_id, 'confirmed', {
        changed_by: 'system',
        notes: 'Payment completed successfully'
      });

      logger.info('Payment confirmed successfully', {
        payment_id: payment.payment_id,
        order_id: payment.order_id,
        amount: confirmedPayment.amount
      });

      return {
        success: true,
        message: 'Payment confirmed successfully',
        data: updatedPayment
      };
    } catch (error) {
      logger.error('Payment confirmation failed:', error);
      throw error;
    }
  }

  /**
   * Process payment refund
   * @param {string} paymentId - Payment ID
   * @param {number} refundAmount - Refund amount
   * @param {string} reason - Refund reason
   * @returns {Promise<Object>} Refund result
   */
  async processRefund(paymentId, refundAmount, reason) {
    try {
      const payment = await this.paymentModel.findById(paymentId);
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'succeeded') {
        throw new Error('Cannot refund payment that is not successful');
      }

      let refundResult;

      switch (payment.payment_method) {
        case 'stripe':
          refundResult = await this.processStripeRefund(payment, refundAmount, reason);
          break;
        case 'paypal':
          refundResult = await this.processPayPalRefund(payment, refundAmount, reason);
          break;
        case 'razorpay':
          refundResult = await this.processRazorpayRefund(payment, refundAmount, reason);
          break;
        case 'cod':
          refundResult = await this.processCashOnDeliveryRefund(payment, refundAmount, reason);
          break;
        default:
          throw new Error('Unsupported payment method for refund');
      }

      // Update payment record
      const updatedPayment = await this.paymentModel.processRefund(
        paymentId,
        refundAmount,
        reason,
        refundResult
      );

      logger.info('Payment refund processed', {
        payment_id: paymentId,
        refund_amount: refundAmount,
        reason
      });

      return {
        success: true,
        message: 'Refund processed successfully',
        data: updatedPayment
      };
    } catch (error) {
      logger.error('Payment refund failed:', error);
      throw error;
    }
  }

  /**
   * Create Stripe payment intent
   * @param {Object} order - Order data
   * @param {Object} paymentData - Payment data
   * @returns {Promise<Object>} Stripe payment intent
   */
  async createStripePaymentIntent(order, paymentData) {
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(order.total_amount * 100), // Convert to cents
        currency: 'usd',
        metadata: {
          order_id: order.order_id,
          order_number: order.order_number
        },
        automatic_payment_methods: {
          enabled: true
        },
        receipt_email: paymentData.customer_email
      });

      return {
        id: paymentIntent.id,
        client_secret: paymentIntent.client_secret,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency
      };
    } catch (error) {
      logger.error('Stripe payment intent creation failed:', error);
      throw error;
    }
  }

  /**
   * Create PayPal payment
   * @param {Object} order - Order data
   * @param {Object} paymentData - Payment data
   * @returns {Promise<Object>} PayPal payment
   */
  async createPayPalPayment(order, paymentData) {
    return new Promise((resolve, reject) => {
      const payment_data = {
        intent: 'sale',
        payer: {
          payment_method: 'paypal'
        },
        transactions: [{
          amount: {
            total: order.total_amount.toFixed(2),
            currency: 'USD'
          },
          description: `Order ${order.order_number}`,
          custom: order.order_id
        }],
        redirect_urls: {
          return_url: `${process.env.CORS_ORIGIN}/payment/success`,
          cancel_url: `${process.env.CORS_ORIGIN}/payment/cancel`
        }
      };

      paypal.payment.create(payment_data, (error, payment) => {
        if (error) {
          logger.error('PayPal payment creation failed:', error);
          reject(error);
        } else {
          resolve({
            id: payment.id,
            approval_url: payment.links.find(link => link.rel === 'approval_url')?.href,
            amount: order.total_amount
          });
        }
      });
    });
  }

  /**
   * Create Razorpay order
   * @param {Object} order - Order data
   * @param {Object} paymentData - Payment data
   * @returns {Promise<Object>} Razorpay order
   */
  async createRazorpayOrder(order, paymentData) {
    try {
      const options = {
        amount: Math.round(order.total_amount * 100), // Convert to paise
        currency: 'INR',
        receipt: order.order_number,
        notes: {
          order_id: order.order_id
        }
      };

      const razorpayOrder = await this.razorpay.orders.create(options);

      return {
        id: razorpayOrder.id,
        razorpay_order_id: razorpayOrder.id,
        amount: razorpayOrder.amount / 100,
        currency: razorpayOrder.currency
      };
    } catch (error) {
      logger.error('Razorpay order creation failed:', error);
      throw error;
    }
  }

  /**
   * Create cash on delivery payment
   * @param {Object} order - Order data
   * @returns {Promise<Object>} COD payment
   */
  async createCashOnDeliveryPayment(order) {
    return {
      id: `cod-${order.order_id}`,
      order_id: order.order_id,
      amount: order.total_amount,
      status: 'pending',
      payment_method: 'cod'
    };
  }

  /**
   * Confirm Stripe payment
   * @param {Object} payment - Payment record
   * @param {Object} confirmationData - Confirmation data
   * @returns {Promise<Object>} Confirmed payment
   */
  async confirmStripePayment(payment, confirmationData) {
    try {
      const paymentIntent = await stripe.paymentIntents.retrieve(payment.payment_intent_id);
      
      if (paymentIntent.status !== 'succeeded') {
        throw new Error('Payment intent not successful');
      }

      return {
        charge_id: paymentIntent.charges.data[0]?.id,
        transaction_id: paymentIntent.id,
        amount: paymentIntent.amount / 100
      };
    } catch (error) {
      logger.error('Stripe payment confirmation failed:', error);
      throw error;
    }
  }

  /**
   * Confirm PayPal payment
   * @param {Object} payment - Payment record
   * @param {Object} confirmationData - Confirmation data
   * @returns {Promise<Object>} Confirmed payment
   */
  async confirmPayPalPayment(payment, confirmationData) {
    return new Promise((resolve, reject) => {
      paypal.payment.execute(confirmationData.payment_id, confirmationData.payer_data, (error, payment) => {
        if (error) {
          logger.error('PayPal payment execution failed:', error);
          reject(error);
        } else {
          resolve({
            transaction_id: payment.id,
            amount: parseFloat(payment.transactions[0].amount.total)
          });
        }
      });
    });
  }

  /**
   * Confirm Razorpay payment
   * @param {Object} payment - Payment record
   * @param {Object} confirmationData - Confirmation data
   * @returns {Promise<Object>} Confirmed payment
   */
  async confirmRazorpayPayment(payment, confirmationData) {
    try {
      const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = confirmationData;
      
      // Verify signature
      const crypto = require('crypto');
      const generatedSignature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        throw new Error('Invalid payment signature');
      }

      // Capture payment
      const paymentCapture = await this.razorpay.payments.capture(razorpay_payment_id, payment.amount * 100, 'INR');

      return {
        transaction_id: paymentCapture.id,
        amount: paymentCapture.amount / 100
      };
    } catch (error) {
      logger.error('Razorpay payment confirmation failed:', error);
      throw error;
    }
  }

  /**
   * Confirm cash on delivery payment
   * @param {Object} payment - Payment record
   * @returns {Promise<Object>} Confirmed payment
   */
  async confirmCashOnDeliveryPayment(payment) {
    return {
      transaction_id: payment.payment_id,
      amount: payment.amount
    };
  }

  /**
   * Process Stripe refund
   * @param {Object} payment - Payment record
   * @param {number} refundAmount - Refund amount
   * @param {string} reason - Refund reason
   * @returns {Promise<Object>} Refund result
   */
  async processStripeRefund(payment, refundAmount, reason) {
    try {
      const refund = await stripe.refunds.create({
        payment_intent: payment.payment_intent_id,
        amount: Math.round(refundAmount * 100), // Convert to cents
        reason: 'requested_by_customer',
        metadata: {
          order_id: payment.order_id,
          refund_reason: reason
        }
      });

      return {
        refund_id: refund.id,
        amount: refund.amount / 100
      };
    } catch (error) {
      logger.error('Stripe refund failed:', error);
      throw error;
    }
  }

  /**
   * Process PayPal refund
   * @param {Object} payment - Payment record
   * @param {number} refundAmount - Refund amount
   * @param {string} reason - Refund reason
   * @returns {Promise<Object>} Refund result
   */
  async processPayPalRefund(payment, refundAmount, reason) {
    return new Promise((resolve, reject) => {
      const refund_data = {
        amount: {
          total: refundAmount.toFixed(2),
          currency: 'USD'
        }
      };

      paypal.sale.refund(payment.transaction_id, refund_data, (error, refund) => {
        if (error) {
          logger.error('PayPal refund failed:', error);
          reject(error);
        } else {
          resolve({
            refund_id: refund.id,
            amount: parseFloat(refund.amount.total)
          });
        }
      });
    });
  }

  /**
   * Process Razorpay refund
   * @param {Object} payment - Payment record
   * @param {number} refundAmount - Refund amount
   * @param {string} reason - Refund reason
   * @returns {Promise<Object>} Refund result
   */
  async processRazorpayRefund(payment, refundAmount, reason) {
    try {
      const refund = await this.razorpay.payments.refund(payment.transaction_id, {
        amount: Math.round(refundAmount * 100) // Convert to paise
      });

      return {
        refund_id: refund.id,
        amount: refund.amount / 100
      };
    } catch (error) {
      logger.error('Razorpay refund failed:', error);
      throw error;
    }
  }

  /**
   * Process cash on delivery refund
   * @param {Object} payment - Payment record
   * @param {number} refundAmount - Refund amount
   * @param {string} reason - Refund reason
   * @returns {Promise<Object>} Refund result
   */
  async processCashOnDeliveryRefund(payment, refundAmount, reason) {
    return {
      refund_id: `cod-refund-${payment.order_id}`,
      amount: refundAmount
    };
  }

  /**
   * Handle webhook events
   * @param {string} gateway - Payment gateway
   * @param {Object} event - Webhook event
   * @returns {Promise<Object>} Webhook result
   */
  async handleWebhook(gateway, event) {
    try {
      switch (gateway) {
        case 'stripe':
          return await this.handleStripeWebhook(event);
        case 'paypal':
          return await this.handlePayPalWebhook(event);
        case 'razorpay':
          return await this.handleRazorpayWebhook(event);
        default:
          throw new Error('Unsupported webhook gateway');
      }
    } catch (error) {
      logger.error('Webhook handling failed:', error);
      throw error;
    }
  }

  /**
   * Handle Stripe webhook
   * @param {Object} event - Stripe event
   * @returns {Promise<Object>} Webhook result
   */
  async handleStripeWebhook(event) {
    try {
      const eventType = event.type;
      const paymentIntent = event.data.object;

      switch (eventType) {
        case 'payment_intent.succeeded':
          await this.handleStripePaymentSuccess(paymentIntent);
          break;
        case 'payment_intent.payment_failed':
          await this.handleStripePaymentFailure(paymentIntent);
          break;
        default:
          logger.info('Unhandled Stripe webhook event:', eventType);
      }

      return {
        success: true,
        message: 'Stripe webhook processed successfully',
        event_type: eventType
      };
    } catch (error) {
      logger.error('Stripe webhook handling failed:', error);
      throw error;
    }
  }

  /**
   * Handle Stripe payment success
   * @param {Object} paymentIntent - Payment intent
   * @returns {Promise<void>}
   */
  async handleStripePaymentSuccess(paymentIntent) {
    try {
      const payment = await this.paymentModel.findByPaymentIntentId(paymentIntent.id);
      if (payment && payment.status === 'pending') {
        await this.confirmPayment(paymentIntent.id, {
          payment_method: 'stripe'
        });
      }
    } catch (error) {
      logger.error('Stripe payment success handling failed:', error);
    }
  }

  /**
   * Handle Stripe payment failure
   * @param {Object} paymentIntent - Payment intent
   * @returns {Promise<void>}
   */
  async handleStripePaymentFailure(paymentIntent) {
    try {
      const payment = await this.paymentModel.findByPaymentIntentId(paymentIntent.id);
      if (payment && payment.status === 'pending') {
        await this.paymentModel.updateStatus(payment.payment_id, 'failed', {
          reason: paymentIntent.last_payment_error?.message || 'Payment failed'
        });

        // Update order payment status
        await this.orderModel.updatePaymentStatus(payment.order_id, 'failed');
      }
    } catch (error) {
      logger.error('Stripe payment failure handling failed:', error);
    }
  }

  /**
   * Handle PayPal webhook
   * @param {Object} event - PayPal event
   * @returns {Promise<Object>} Webhook result
   */
  async handlePayPalWebhook(event) {
    // PayPal webhook implementation
    logger.info('PayPal webhook received:', event);
    
    return {
      success: true,
      message: 'PayPal webhook processed successfully'
    };
  }

  /**
   * Handle Razorpay webhook
   * @param {Object} event - Razorpay event
   * @returns {Promise<Object>} Webhook result
   */
  async handleRazorpayWebhook(event) {
    // Razorpay webhook implementation
    logger.info('Razorpay webhook received:', event);
    
    return {
      success: true,
      message: 'Razorpay webhook processed successfully'
    };
  }

  /**
   * Get payment methods
   * @returns {Promise<Array>} Available payment methods
   */
  getPaymentMethods() {
    return [
      {
        id: 'stripe',
        name: 'Credit/Debit Card',
        description: 'Pay with Visa, Mastercard, or other cards',
        enabled: !!process.env.STRIPE_SECRET_KEY
      },
      {
        id: 'paypal',
        name: 'PayPal',
        description: 'Pay with your PayPal account',
        enabled: !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET)
      },
      {
        id: 'razorpay',
        name: 'Razorpay',
        description: 'Pay with UPI, cards, or wallets',
        enabled: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
      },
      {
        id: 'cod',
        name: 'Cash on Delivery',
        description: 'Pay when you receive your order',
        enabled: true
      }
    ];
  }

  /**
   * Get payment statistics
   * @param {Object} filters - Statistics filters
   * @returns {Promise<Object>} Payment statistics
   */
  async getPaymentStatistics(filters = {}) {
    try {
      const stats = await this.paymentModel.getStatistics(filters);
      const methodPerformance = await this.paymentModel.getMethodPerformance(filters);

      return {
        success: true,
        message: 'Payment statistics retrieved successfully',
        data: {
          ...stats,
          method_performance: methodPerformance
        }
      };
    } catch (error) {
      logger.error('Failed to get payment statistics:', error);
      throw error;
    }
  }
}

module.exports = PaymentService;
