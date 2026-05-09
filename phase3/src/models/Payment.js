const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class Payment {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new payment record
   * @param {Object} paymentData - Payment data
   * @returns {Promise<Object>} Created payment
   */
  async create(paymentData) {
    try {
      const newPayment = {
        payment_id: uuidv4(),
        order_id: paymentData.order_id,
        customer_id: paymentData.customer_id,
        payment_method: paymentData.payment_method,
        payment_gateway: paymentData.payment_gateway,
        transaction_id: paymentData.transaction_id,
        payment_intent_id: paymentData.payment_intent_id,
        charge_id: paymentData.charge_id,
        amount: paymentData.amount,
        currency: paymentData.currency || 'USD',
        fee_amount: paymentData.fee_amount || 0,
        net_amount: paymentData.net_amount || paymentData.amount,
        status: 'pending',
        card_type: paymentData.card_type,
        card_last_four: paymentData.card_last_four,
        card_brand: paymentData.card_brand,
        wallet_type: paymentData.wallet_type,
        upi_id: paymentData.upi_id,
        gateway_response: paymentData.gateway_response || {},
        gateway_metadata: paymentData.gateway_metadata || {},
        ip_address: paymentData.ip_address,
        user_agent: paymentData.user_agent,
        payment_metadata: paymentData.payment_metadata || {}
      };

      const [payment] = await this.db('payments').insert(newPayment).returning('*');
      
      logger.info('Payment created successfully', {
        payment_id: payment.payment_id,
        order_id: payment.order_id,
        customer_id: payment.customer_id,
        amount: payment.amount,
        payment_method: payment.payment_method
      });

      return payment;
    } catch (error) {
      logger.error('Error creating payment:', error);
      throw error;
    }
  }

  /**
   * Find payment by ID
   * @param {string} paymentId - Payment ID
   * @returns {Promise<Object|null>} Payment data or null
   */
  async findById(paymentId) {
    try {
      const payment = await this.db('payments')
        .where({ payment_id: paymentId })
        .first();

      return payment || null;
    } catch (error) {
      logger.error('Error finding payment by ID:', error);
      throw error;
    }
  }

  /**
   * Find payment by transaction ID
   * @param {string} transactionId - Transaction ID
   * @returns {Promise<Object|null>} Payment data or null
   */
  async findByTransactionId(transactionId) {
    try {
      const payment = await this.db('payments')
        .where({ transaction_id: transactionId })
        .first();

      return payment || null;
    } catch (error) {
      logger.error('Error finding payment by transaction ID:', error);
      throw error;
    }
  }

  /**
   * Find payment by payment intent ID
   * @param {string} paymentIntentId - Payment intent ID
   * @returns {Promise<Object|null>} Payment data or null
   */
  async findByPaymentIntentId(paymentIntentId) {
    try {
      const payment = await this.db('payments')
        .where({ payment_intent_id: paymentIntentId })
        .first();

      return payment || null;
    } catch (error) {
      logger.error('Error finding payment by payment intent ID:', error);
      throw error;
    }
  }

  /**
   * Find payments by order ID
   * @param {string} orderId - Order ID
   * @returns {Promise<Array>} Array of payments
   */
  async findByOrderId(orderId) {
    try {
      const payments = await this.db('payments')
        .where({ order_id: orderId })
        .orderBy('created_at', 'desc');

      return payments;
    } catch (error) {
      logger.error('Error finding payments by order ID:', error);
      throw error;
    }
  }

  /**
   * Find payments by customer ID
   * @param {string} customerId - Customer ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of payments
   */
  async findByCustomerId(customerId, options = {}) {
    try {
      const { status, limit = 20, page = 1, sortBy = 'created_at', sortOrder = 'desc' } = options;

      let query = this.db('payments').where({ customer_id: customerId });

      if (status) {
        if (Array.isArray(status)) {
          query = query.whereIn('status', status);
        } else {
          query = query.where({ status });
        }
      }

      const validSortFields = ['created_at', 'updated_at', 'amount', 'status'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const payments = await query
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return payments;
    } catch (error) {
      logger.error('Error finding payments by customer ID:', error);
      throw error;
    }
  }

  /**
   * Update payment status
   * @param {string} paymentId - Payment ID
   * @param {string} newStatus - New status
   * @param {Object} metadata - Update metadata
   * @returns {Promise<Object>} Updated payment
   */
  async updateStatus(paymentId, newStatus, metadata = {}) {
    try {
      const updateData = {
        status: newStatus,
        updated_at: new Date()
      };

      // Add status-specific timestamps and data
      if (newStatus === 'succeeded') {
        updateData.authorized_at = new Date();
        updateData.captured_at = new Date();
      } else if (newStatus === 'failed') {
        updateData.failed_at = new Date();
        updateData.failure_reason = metadata.reason || {};
      } else if (newStatus === 'refunded') {
        updateData.refunded_at = new Date();
        updateData.refunded_amount = metadata.refunded_amount || 0;
        updateData.refund_reason = metadata.reason;
        updateData.refund_id = metadata.refund_id;
        updateData.refund_metadata = metadata.refund_metadata || {};
      }

      const [payment] = await this.db('payments')
        .where({ payment_id: paymentId })
        .update(updateData)
        .returning('*');

      if (!payment) {
        throw new Error('Payment not found');
      }

      logger.info('Payment status updated', {
        payment_id: paymentId,
        new_status: newStatus,
        metadata
      });

      return payment;
    } catch (error) {
      logger.error('Error updating payment status:', error);
      throw error;
    }
  }

  /**
   * Update payment with gateway response
   * @param {string} paymentId - Payment ID
   * @param {Object} gatewayResponse - Gateway response data
   * @returns {Promise<Object>} Updated payment
   */
  async updateGatewayResponse(paymentId, gatewayResponse) {
    try {
      const [payment] = await this.db('payments')
        .where({ payment_id: paymentId })
        .update({
          gateway_response: gatewayResponse,
          updated_at: new Date()
        })
        .returning('*');

      if (!payment) {
        throw new Error('Payment not found');
      }

      logger.info('Payment gateway response updated', {
        payment_id: paymentId
      });

      return payment;
    } catch (error) {
      logger.error('Error updating payment gateway response:', error);
      throw error;
    }
  }

  /**
   * Process payment refund
   * @param {string} paymentId - Payment ID
   * @param {number} refundAmount - Refund amount
   * @param {string} reason - Refund reason
   * @param {Object} refundMetadata - Refund metadata
   * @returns {Promise<Object>} Updated payment
   */
  async processRefund(paymentId, refundAmount, reason, refundMetadata = {}) {
    try {
      const payment = await this.findById(paymentId);
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'succeeded') {
        throw new Error('Cannot refund payment that is not successful');
      }

      if (refundAmount > payment.net_amount) {
        throw new Error('Refund amount cannot exceed net amount');
      }

      const updateData = {
        status: 'refunded',
        refunded_amount: refundAmount,
        refunded_at: new Date(),
        refund_reason: reason,
        refund_metadata: refundMetadata,
        updated_at: new Date()
      };

      // If full refund, update status to refunded
      if (refundAmount >= payment.net_amount) {
        updateData.status = 'refunded';
      } else {
        updateData.status = 'partially_refunded';
      }

      const [updatedPayment] = await this.db('payments')
        .where({ payment_id: paymentId })
        .update(updateData)
        .returning('*');

      logger.info('Payment refund processed', {
        payment_id: paymentId,
        refund_amount: refundAmount,
        reason
      });

      return updatedPayment;
    } catch (error) {
      logger.error('Error processing payment refund:', error);
      throw error;
    }
  }

  /**
   * Get payment statistics
   * @param {Object} filters - Statistics filters
   * @returns {Promise<Object>} Payment statistics
   */
  async getStatistics(filters = {}) {
    try {
      const { customer_id, restaurant_id, date_from, date_to, payment_method } = filters;

      let query = this.db('payments');

      if (customer_id) {
        query = query.where('customer_id', customer_id);
      }

      if (restaurant_id) {
        // Join with orders to filter by restaurant
        query = query.join('orders', 'payments.order_id', 'orders.order_id')
          .where('orders.restaurant_id', restaurant_id);
      }

      if (date_from) {
        query = query.where('payments.created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('payments.created_at', '<=', date_to);
      }

      if (payment_method) {
        query = query.where('payment_method', payment_method);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_payments'),
          this.db.raw('SUM(amount) as total_amount'),
          this.db.raw('SUM(net_amount) as total_net_amount'),
          this.db.raw('SUM(fee_amount) as total_fees'),
          this.db.raw('AVG(amount) as average_amount'),
          this.db.raw('SUM(CASE WHEN status = \'succeeded\' THEN 1 ELSE 0 END) as successful_payments'),
          this.db.raw('SUM(CASE WHEN status = \'failed\' THEN 1 ELSE 0 END) as failed_payments'),
          this.db.raw('SUM(CASE WHEN status = \'refunded\' THEN 1 ELSE 0 END) as refunded_payments')
        )
        .first();

      // Get status breakdown
      const statusBreakdown = await query.clone()
        .select('status', this.db.raw('COUNT(*) as count'))
        .groupBy('status')
        .orderBy('count', 'desc');

      // Get payment method breakdown
      const methodBreakdown = await query.clone()
        .select('payment_method', this.db.raw('COUNT(*) as count'))
        .groupBy('payment_method')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_payments: parseInt(stats.total_payments) || 0,
        total_amount: parseFloat(stats.total_amount) || 0,
        total_net_amount: parseFloat(stats.total_net_amount) || 0,
        total_fees: parseFloat(stats.total_fees) || 0,
        average_amount: parseFloat(stats.average_amount) || 0,
        successful_payments: parseInt(stats.successful_payments) || 0,
        failed_payments: parseInt(stats.failed_payments) || 0,
        refunded_payments: parseInt(stats.refunded_payments) || 0,
        success_rate: stats.total_payments > 0 ? 
          ((parseInt(stats.successful_payments) / parseInt(stats.total_payments)) * 100).toFixed(2) : 0,
        status_breakdown: statusBreakdown,
        method_breakdown: methodBreakdown
      };
    } catch (error) {
      logger.error('Error getting payment statistics:', error);
      throw error;
    }
  }

  /**
   * Search payments
   * @param {Object} filters - Search filters
   * @returns {Promise<Object>} Search results
   */
  async search(filters = {}) {
    try {
      const {
        customer_id,
        order_id,
        status,
        payment_method,
        transaction_id,
        date_from,
        date_to,
        min_amount,
        max_amount,
        page = 1,
        limit = 20,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = filters;

      let query = this.db('payments');

      // Apply filters
      if (customer_id) {
        query = query.where('customer_id', customer_id);
      }

      if (order_id) {
        query = query.where('order_id', order_id);
      }

      if (status) {
        if (Array.isArray(status)) {
          query = query.whereIn('status', status);
        } else {
          query = query.where({ status });
        }
      }

      if (payment_method) {
        query = query.where('payment_method', payment_method);
      }

      if (transaction_id) {
        query = query.where('transaction_id', 'ilike', `%${transaction_id}%`);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      if (min_amount) {
        query = query.where('amount', '>=', min_amount);
      }

      if (max_amount) {
        query = query.where('amount', '<=', max_amount);
      }

      // Get total count
      const totalQuery = query.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['created_at', 'updated_at', 'amount', 'status'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const payments = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        payments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error searching payments:', error);
      throw error;
    }
  }

  /**
   * Get failed payments for retry
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Failed payments
   */
  async getFailedPayments(options = {}) {
    try {
      const { limit = 10, hours_ago = 24 } = options;

      const cutoffTime = new Date(Date.now() - hours_ago * 60 * 60 * 1000);

      const payments = await this.db('payments')
        .where({ status: 'failed' })
        .where('created_at', '>=', cutoffTime)
        .orderBy('created_at', 'desc')
        .limit(limit);

      return payments;
    } catch (error) {
      logger.error('Error getting failed payments:', error);
      throw error;
    }
  }

  /**
   * Update payment risk assessment
   * @param {string} paymentId - Payment ID
   * @param {Object} riskData - Risk assessment data
   * @returns {Promise<Object>} Updated payment
   */
  async updateRiskAssessment(paymentId, riskData) {
    try {
      const [payment] = await this.db('payments')
        .where({ payment_id: paymentId })
        .update({
          is_high_risk: riskData.is_high_risk || false,
          risk_score: riskData.risk_score,
          fraud_checks: riskData.fraud_checks || {},
          updated_at: new Date()
        })
        .returning('*');

      if (!payment) {
        throw new Error('Payment not found');
      }

      logger.info('Payment risk assessment updated', {
        payment_id: paymentId,
        is_high_risk: riskData.is_high_risk,
        risk_score: riskData.risk_score
      });

      return payment;
    } catch (error) {
      logger.error('Error updating payment risk assessment:', error);
      throw error;
    }
  }

  /**
   * Get payment by customer and order
   * @param {string} customerId - Customer ID
   * @param {string} orderId - Order ID
   * @returns {Promise<Object|null>} Payment data or null
   */
  async findByCustomerAndOrder(customerId, orderId) {
    try {
      const payment = await this.db('payments')
        .where({ customer_id: customerId, order_id: orderId })
        .first();

      return payment || null;
    } catch (error) {
      logger.error('Error finding payment by customer and order:', error);
      throw error;
    }
  }

  /**
   * Get daily payment totals
   * @param {number} days - Number of days to look back
   * @returns {Promise<Array>} Daily totals
   */
  async getDailyTotals(days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const totals = await this.db('payments')
        .where('created_at', '>=', startDate)
        .select(
          this.db.raw('DATE(created_at) as date'),
          this.db.raw('COUNT(*) as payment_count'),
          this.db.raw('SUM(amount) as total_amount'),
          this.db.raw('SUM(net_amount) as net_amount'),
          this.db.raw('SUM(fee_amount) as total_fees')
        )
        .groupBy(this.db.raw('DATE(created_at)'))
        .orderBy('date', 'desc');

      return totals.map(total => ({
        ...total,
        payment_count: parseInt(total.payment_count),
        total_amount: parseFloat(total.total_amount),
        net_amount: parseFloat(total.net_amount),
        total_fees: parseFloat(total.total_fees)
      }));
    } catch (error) {
      logger.error('Error getting daily payment totals:', error);
      throw error;
    }
  }

  /**
   * Get payment method performance metrics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Performance metrics
   */
  async getMethodPerformance(filters = {}) {
    try {
      const { date_from, date_to } = filters;

      let query = this.db('payments');

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      const metrics = await query
        .select('payment_method')
        .select(
          this.db.raw('COUNT(*) as total_transactions'),
          this.db.raw('SUM(CASE WHEN status = \'succeeded\' THEN 1 ELSE 0 END) as successful_transactions'),
          this.db.raw('SUM(CASE WHEN status = \'succeeded\' THEN amount ELSE 0 END) as successful_amount'),
          this.db.raw('SUM(amount) as total_amount'),
          this.db.raw('SUM(fee_amount) as total_fees'),
          this.db.raw('AVG(CASE WHEN status = \'succeeded\' THEN amount END) as avg_successful_amount')
        )
        .groupBy('payment_method')
        .orderBy('successful_transactions', 'desc');

      return metrics.map(metric => ({
        payment_method: metric.payment_method,
        total_transactions: parseInt(metric.total_transactions),
        successful_transactions: parseInt(metric.successful_transactions),
        failed_transactions: parseInt(metric.total_transactions) - parseInt(metric.successful_transactions),
        success_rate: metric.total_transactions > 0 ? 
          ((parseInt(metric.successful_transactions) / parseInt(metric.total_transactions)) * 100).toFixed(2) : 0,
        total_amount: parseFloat(metric.total_amount),
        successful_amount: parseFloat(metric.successful_amount),
        total_fees: parseFloat(metric.total_fees),
        avg_successful_amount: parseFloat(metric.avg_successful_amount) || 0
      }));
    } catch (error) {
      logger.error('Error getting payment method performance:', error);
      throw error;
    }
  }
}

module.exports = Payment;
