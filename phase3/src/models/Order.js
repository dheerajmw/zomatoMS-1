const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class Order {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new order
   * @param {Object} orderData - Order data
   * @returns {Promise<Object>} Created order
   */
  async create(orderData) {
    try {
      // Generate unique order number
      const orderNumber = this.generateOrderNumber();

      const newOrder = {
        order_id: uuidv4(),
        customer_id: orderData.customer_id,
        restaurant_id: orderData.restaurant_id,
        order_number: orderNumber,
        status: 'pending',
        payment_status: 'pending',
        order_type: orderData.order_type || 'delivery',
        subtotal: orderData.subtotal,
        delivery_charge: orderData.delivery_charge || 0,
        service_fee: orderData.service_fee || 0,
        tax_amount: orderData.tax_amount || 0,
        discount_amount: orderData.discount_amount || 0,
        total_amount: orderData.total_amount,
        delivery_address_line_1: orderData.delivery_address_line_1,
        delivery_address_line_2: orderData.delivery_address_line_2,
        delivery_city: orderData.delivery_city,
        delivery_state: orderData.delivery_state,
        delivery_postal_code: orderData.delivery_postal_code,
        delivery_country: orderData.delivery_country || 'USA',
        delivery_latitude: orderData.delivery_latitude,
        delivery_longitude: orderData.delivery_longitude,
        delivery_instructions: orderData.delivery_instructions,
        contact_phone: orderData.contact_phone,
        scheduled_delivery_time: orderData.scheduled_delivery_time,
        estimated_delivery_time: orderData.estimated_delivery_time,
        payment_method: orderData.payment_method,
        payment_intent_id: orderData.payment_intent_id,
        customer_notes: orderData.customer_notes,
        order_metadata: orderData.order_metadata || {},
        payment_metadata: orderData.payment_metadata || {},
        delivery_metadata: orderData.delivery_metadata || {}
      };

      const [order] = await this.db('orders').insert(newOrder).returning('*');
      
      logger.info('Order created successfully', {
        order_id: order.order_id,
        order_number: order.order_number,
        customer_id: order.customer_id,
        restaurant_id: order.restaurant_id,
        total_amount: order.total_amount
      });

      return order;
    } catch (error) {
      logger.error('Error creating order:', error);
      throw error;
    }
  }

  /**
   * Find order by ID
   * @param {string} orderId - Order ID
   * @returns {Promise<Object|null>} Order data or null
   */
  async findById(orderId) {
    try {
      const order = await this.db('orders')
        .where({ order_id: orderId })
        .first();

      return order || null;
    } catch (error) {
      logger.error('Error finding order by ID:', error);
      throw error;
    }
  }

  /**
   * Find order by order number
   * @param {string} orderNumber - Order number
   * @returns {Promise<Object|null>} Order data or null
   */
  async findByOrderNumber(orderNumber) {
    try {
      const order = await this.db('orders')
        .where({ order_number: orderNumber })
        .first();

      return order || null;
    } catch (error) {
      logger.error('Error finding order by order number:', error);
      throw error;
    }
  }

  /**
   * Find orders by customer ID
   * @param {string} customerId - Customer ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of orders
   */
  async findByCustomerId(customerId, options = {}) {
    try {
      const { status, limit = 20, page = 1, sortBy = 'created_at', sortOrder = 'desc' } = options;

      let query = this.db('orders').where({ customer_id: customerId });

      if (status) {
        query = query.where({ status });
      }

      const validSortFields = ['created_at', 'updated_at', 'total_amount', 'status', 'scheduled_delivery_time'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const orders = await query
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return orders;
    } catch (error) {
      logger.error('Error finding orders by customer ID:', error);
      throw error;
    }
  }

  /**
   * Find orders by restaurant ID
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of orders
   */
  async findByRestaurantId(restaurantId, options = {}) {
    try {
      const { status, limit = 20, page = 1, sortBy = 'created_at', sortOrder = 'desc' } = options;

      let query = this.db('orders').where({ restaurant_id: restaurantId });

      if (status) {
        query = query.where({ status });
      }

      const validSortFields = ['created_at', 'updated_at', 'total_amount', 'status', 'scheduled_delivery_time'];
      const sortField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
      const sortDirection = sortOrder === 'asc' ? 'asc' : 'desc';

      const orders = await query
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return orders;
    } catch (error) {
      logger.error('Error finding orders by restaurant ID:', error);
      throw error;
    }
  }

  /**
   * Update order status
   * @param {string} orderId - Order ID
   * @param {string} newStatus - New status
   * @param {Object} metadata - Update metadata
   * @returns {Promise<Object>} Updated order
   */
  async updateStatus(orderId, newStatus, metadata = {}) {
    try {
      const updateData = {
        status: newStatus,
        updated_at: new Date()
      };

      // Add status-specific timestamps
      if (newStatus === 'delivered') {
        updateData.actual_delivery_time = new Date();
      } else if (newStatus === 'ready_for_pickup') {
        updateData.ready_time = new Date();
      } else if (newStatus === 'cancelled') {
        updateData.cancelled_at = new Date();
        updateData.cancellation_reason = metadata.reason || '';
        updateData.cancelled_by = metadata.changed_by || 'system';
      }

      const [order] = await this.db('orders')
        .where({ order_id: orderId })
        .update(updateData)
        .returning('*');

      if (!order) {
        throw new Error('Order not found');
      }

      // Log status change in timeline
      await this.logStatusChange(orderId, null, newStatus, metadata);

      logger.info('Order status updated', {
        order_id: orderId,
        new_status: newStatus,
        changed_by: metadata.changed_by || 'system'
      });

      return order;
    } catch (error) {
      logger.error('Error updating order status:', error);
      throw error;
    }
  }

  /**
   * Update payment status
   * @param {string} orderId - Order ID
   * @param {string} paymentStatus - Payment status
   * @param {Object} paymentData - Payment data
   * @returns {Promise<Object>} Updated order
   */
  async updatePaymentStatus(orderId, paymentStatus, paymentData = {}) {
    try {
      const updateData = {
        payment_status: paymentStatus,
        updated_at: new Date(),
        payment_metadata: {
          ...paymentData,
          updated_at: new Date().toISOString()
        }
      };

      // Add payment-specific fields
      if (paymentStatus === 'completed') {
        updateData.paid_amount = paymentData.amount || 0;
        updateData.transaction_id = paymentData.transaction_id;
        updateData.payment_intent_id = paymentData.payment_intent_id;
      }

      const [order] = await this.db('orders')
        .where({ order_id: orderId })
        .update(updateData)
        .returning('*');

      if (!order) {
        throw new Error('Order not found');
      }

      logger.info('Order payment status updated', {
        order_id: orderId,
        payment_status,
        transaction_id: paymentData.transaction_id
      });

      return order;
    } catch (error) {
      logger.error('Error updating payment status:', error);
      throw error;
    }
  }

  /**
   * Cancel order
   * @param {string} orderId - Order ID
   * @param {Object} cancellationData - Cancellation data
   * @returns {Promise<Object>} Updated order
   */
  async cancelOrder(orderId, cancellationData) {
    try {
      const { reason, cancelled_by, refund_amount = 0 } = cancellationData;

      const updateData = {
        status: 'cancelled',
        cancelled_at: new Date(),
        cancellation_reason: reason,
        cancelled_by,
        updated_at: new Date()
      };

      if (refund_amount > 0) {
        updateData.refund_amount = refund_amount;
        updateData.refunded_at = new Date();
        updateData.refund_reason = reason;
      }

      const [order] = await this.db('orders')
        .where({ order_id: orderId })
        .update(updateData)
        .returning('*');

      if (!order) {
        throw new Error('Order not found');
      }

      // Log status change
      await this.logStatusChange(orderId, null, 'cancelled', {
        changed_by: cancelled_by,
        notes: reason
      });

      logger.info('Order cancelled', {
        order_id: orderId,
        cancelled_by,
        reason,
        refund_amount
      });

      return order;
    } catch (error) {
      logger.error('Error cancelling order:', error);
      throw error;
    }
  }

  /**
   * Get order with items
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} Order with items
   */
  async getOrderWithItems(orderId) {
    try {
      const order = await this.findById(orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      // Get order items
      const items = await this.db('order_items')
        .where({ order_id: orderId })
        .orderBy('created_at', 'asc');

      return {
        ...order,
        items
      };
    } catch (error) {
      logger.error('Error getting order with items:', error);
      throw error;
    }
  }

  /**
   * Search orders
   * @param {Object} filters - Search filters
   * @returns {Promise<Object>} Search results
   */
  async search(filters = {}) {
    try {
      const {
        customer_id,
        restaurant_id,
        status,
        payment_status,
        order_type,
        order_number,
        date_from,
        date_to,
        min_amount,
        max_amount,
        page = 1,
        limit = 20,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = filters;

      let query = this.db('orders');

      // Apply filters
      if (customer_id) {
        query = query.where('customer_id', customer_id);
      }

      if (restaurant_id) {
        query = query.where('restaurant_id', restaurant_id);
      }

      if (status) {
        if (Array.isArray(status)) {
          query = query.whereIn('status', status);
        } else {
          query = query.where('status', status);
        }
      }

      if (payment_status) {
        if (Array.isArray(payment_status)) {
          query = query.whereIn('payment_status', payment_status);
        } else {
          query = query.where('payment_status', payment_status);
        }
      }

      if (order_type) {
        query = query.where('order_type', order_type);
      }

      if (order_number) {
        query = query.where('order_number', 'ilike', `%${order_number}%`);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      if (min_amount) {
        query = query.where('total_amount', '>=', min_amount);
      }

      if (max_amount) {
        query = query.where('total_amount', '<=', max_amount);
      }

      // Get total count
      const totalQuery = query.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['created_at', 'updated_at', 'total_amount', 'status', 'scheduled_delivery_time'];
      const sortField = validSortFields.includes(sort_by) ? sortBy : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const orders = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error searching orders:', error);
      throw error;
    }
  }

  /**
   * Get order statistics
   * @param {Object} filters - Statistics filters
   * @returns {Promise<Object>} Order statistics
   */
  async getStatistics(filters = {}) {
    try {
      const { restaurant_id, customer_id, date_from, date_to } = filters;

      let query = this.db('orders');

      if (restaurant_id) {
        query = query.where('restaurant_id', restaurant_id);
      }

      if (customer_id) {
        query = query.where('customer_id', customer_id);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_orders'),
          this.db.raw('SUM(total_amount) as total_revenue'),
          this.db.raw('AVG(total_amount) as average_order_value'),
          this.db.raw('SUM(CASE WHEN status = \'delivered\' THEN 1 ELSE 0 END) as delivered_orders'),
          this.db.raw('SUM(CASE WHEN status = \'cancelled\' THEN 1 ELSE 0 END) as cancelled_orders')
        )
        .first();

      // Get status breakdown
      const statusBreakdown = await query.clone()
        .select('status', this.db.raw('COUNT(*) as count'))
        .groupBy('status')
        .orderBy('count', 'desc');

      // Get payment status breakdown
      const paymentBreakdown = await query.clone()
        .select('payment_status', this.db.raw('COUNT(*) as count'))
        .groupBy('payment_status')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_orders: parseInt(stats.total_orders) || 0,
        total_revenue: parseFloat(stats.total_revenue) || 0,
        average_order_value: parseFloat(stats.average_order_value) || 0,
        delivered_orders: parseInt(stats.delivered_orders) || 0,
        cancelled_orders: parseInt(stats.cancelled_orders) || 0,
        completion_rate: stats.total_orders > 0 ? 
          ((parseInt(stats.delivered_orders) / parseInt(stats.total_orders)) * 100).toFixed(2) : 0,
        status_breakdown: statusBreakdown,
        payment_breakdown: paymentBreakdown
      };
    } catch (error) {
      logger.error('Error getting order statistics:', error);
      throw error;
    }
  }

  /**
   * Generate unique order number
   * @returns {string} Order number
   */
  generateOrderNumber() {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `ORD-${timestamp}-${random}`;
  }

  /**
   * Log status change in timeline
   * @param {string} orderId - Order ID
   * @param {string} fromStatus - Previous status
   * @param {string} toStatus - New status
   * @param {Object} metadata - Timeline metadata
   * @returns {Promise<Object>} Timeline entry
   */
  async logStatusChange(orderId, fromStatus, toStatus, metadata = {}) {
    try {
      const timelineEntry = {
        timeline_id: uuidv4(),
        order_id: orderId,
        from_status: fromStatus,
        to_status: toStatus,
        changed_by: metadata.changed_by || 'system',
        changed_by_id: metadata.changed_by_id,
        notes: metadata.notes,
        latitude: metadata.latitude,
        longitude: metadata.longitude,
        location_description: metadata.location_description,
        status_metadata: metadata.status_metadata || {},
        created_at: new Date()
      };

      const [timeline] = await this.db('order_status_timeline').insert(timelineEntry).returning('*');
      
      logger.debug('Status change logged', {
        order_id: orderId,
        from_status: fromStatus,
        to_status: toStatus
      });

      return timeline;
    } catch (error) {
      logger.error('Error logging status change:', error);
      throw error;
    }
  }

  /**
   * Get order status timeline
   * @param {string} orderId - Order ID
   * @returns {Promise<Array>} Timeline entries
   */
  async getStatusTimeline(orderId) {
    try {
      const timeline = await this.db('order_status_timeline')
        .where({ order_id: orderId })
        .orderBy('created_at', 'asc');

      return timeline;
    } catch (error) {
      logger.error('Error getting status timeline:', error);
      throw error;
    }
  }

  /**
   * Get active orders for a customer
   * @param {string} customerId - Customer ID
   * @returns {Promise<Array>} Active orders
   */
  async getActiveOrders(customerId) {
    try {
      const activeStatuses = ['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery'];
      
      const orders = await this.db('orders')
        .where({ customer_id: customerId })
        .whereIn('status', activeStatuses)
        .orderBy('created_at', 'desc');

      return orders;
    } catch (error) {
      logger.error('Error getting active orders:', error);
      throw error;
    }
  }

  /**
   * Get pending orders for a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<Array>} Pending orders
   */
  async getPendingOrders(restaurantId) {
    try {
      const pendingStatuses = ['pending', 'confirmed', 'preparing'];
      
      const orders = await this.db('orders')
        .where({ restaurant_id: restaurantId })
        .whereIn('status', pendingStatuses)
        .orderBy('created_at', 'asc');

      return orders;
    } catch (error) {
      logger.error('Error getting pending orders:', error);
      throw error;
    }
  }
}

module.exports = Order;
