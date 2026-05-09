const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Payment = require('../models/Payment');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');

class OrderService {
  constructor() {
    this.orderModel = new Order();
    this.orderItemModel = new OrderItem();
    this.paymentModel = new Payment();
  }

  /**
   * Create a new order with items
   * @param {Object} orderData - Order data
   * @param {Array} itemsData - Order items data
   * @returns {Promise<Object>} Created order with items
   */
  async createOrder(orderData, itemsData) {
    try {
      // Validate order data
      this.validateOrderData(orderData);
      this.validateItemsData(itemsData);

      // Calculate order totals
      const calculatedTotals = this.calculateOrderTotals(itemsData, orderData);
      
      // Create order
      const orderDataWithTotals = {
        ...orderData,
        ...calculatedTotals
      };

      const order = await this.orderModel.create(orderDataWithTotals);

      // Create order items
      const itemsWithOrderId = itemsData.map(item => ({
        ...item,
        order_id: order.order_id,
        restaurant_id: order.restaurant_id
      }));

      const orderItems = await this.orderItemModel.createBatch(itemsWithOrderId);

      // Update estimated delivery time
      const prepEstimate = await this.orderItemModel.getPreparationEstimate(order.order_id);
      const estimatedDeliveryTime = this.calculateEstimatedDeliveryTime(order, prepEstimate);
      
      await this.orderModel.update(order.order_id, {
        estimated_delivery_time: estimatedDeliveryTime
      });

      logger.info('Order created successfully', {
        order_id: order.order_id,
        order_number: order.order_number,
        items_count: orderItems.length,
        total_amount: order.total_amount
      });

      return {
        success: true,
        message: 'Order created successfully',
        data: {
          order,
          items: orderItems,
          estimated_delivery_time: estimatedDeliveryTime
        }
      };
    } catch (error) {
      logger.error('Order creation failed:', error);
      throw error;
    }
  }

  /**
   * Get order details with items and payment information
   * @param {string} orderId - Order ID
   * @param {string} userId - User ID (for authorization)
   * @returns {Promise<Object>} Order details
   */
  async getOrderDetails(orderId, userId) {
    try {
      const order = await this.orderModel.getOrderWithItems(orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      // Verify ownership (customer or restaurant)
      if (order.customer_id !== userId) {
        // Check if user is restaurant owner (would need to check restaurant ownership)
        // For now, we'll assume authorization is handled at route level
      }

      // Get payment information
      const payments = await this.paymentModel.findByOrderId(orderId);

      // Get status timeline
      const timeline = await this.orderModel.getStatusTimeline(orderId);

      return {
        success: true,
        message: 'Order details retrieved successfully',
        data: {
          ...order,
          payments,
          timeline
        }
      };
    } catch (error) {
      logger.error('Failed to get order details:', error);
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
  async updateOrderStatus(orderId, newStatus, metadata = {}) {
    try {
      // Validate status transition
      const order = await this.orderModel.findById(orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      if (!this.isValidStatusTransition(order.status, newStatus)) {
        throw new Error(`Invalid status transition from ${order.status} to ${newStatus}`);
      }

      // Update status
      const updatedOrder = await this.orderModel.updateStatus(orderId, newStatus, metadata);

      // Update order items status if needed
      if (this.shouldUpdateItemsStatus(newStatus)) {
        await this.orderItemModel.updateStatusByOrderId(orderId, this.getItemsStatusForOrder(newStatus));
      }

      // Trigger side effects based on status
      await this.handleStatusSideEffects(updatedOrder, newStatus, metadata);

      logger.info('Order status updated successfully', {
        order_id: orderId,
        new_status: newStatus,
        previous_status: order.status
      });

      return {
        success: true,
        message: 'Order status updated successfully',
        data: updatedOrder
      };
    } catch (error) {
      logger.error('Order status update failed:', error);
      throw error;
    }
  }

  /**
   * Cancel order
   * @param {string} orderId - Order ID
   * @param {Object} cancellationData - Cancellation data
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Cancelled order
   */
  async cancelOrder(orderId, cancellationData, userId) {
    try {
      const order = await this.orderModel.findById(orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      // Check if order can be cancelled
      if (!this.canCancelOrder(order)) {
        throw new Error('Order cannot be cancelled at this stage');
      }

      // Verify ownership
      if (order.customer_id !== userId) {
        throw new Error('Unauthorized: You can only cancel your own orders');
      }

      // Cancel order
      const cancelledOrder = await this.orderModel.cancelOrder(orderId, {
        ...cancellationData,
        cancelled_by: 'customer'
      });

      // Cancel order items
      await this.orderItemModel.cancelOrderItems(orderId, cancellationData.reason);

      // Process refund if payment was made
      if (order.payment_status === 'completed') {
        await this.processOrderRefund(order, cancellationData.refund_amount);
      }

      logger.info('Order cancelled successfully', {
        order_id: orderId,
        cancelled_by: 'customer',
        reason: cancellationData.reason
      });

      return {
        success: true,
        message: 'Order cancelled successfully',
        data: cancelledOrder
      };
    } catch (error) {
      logger.error('Order cancellation failed:', error);
      throw error;
    }
  }

  /**
   * Get customer orders
   * @param {string} customerId - Customer ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Customer orders
   */
  async getCustomerOrders(customerId, options = {}) {
    try {
      const orders = await this.orderModel.findByCustomerId(customerId, options);

      // Enrich orders with items count and status
      const enrichedOrders = await Promise.all(
        orders.map(async (order) => {
          const itemsCount = await this.orderItemModel.getItemsStatusCount(order.order_id);
          const payments = await this.paymentModel.findByOrderId(order.order_id);
          
          return {
            ...order,
            items_count: Object.values(itemsCount).reduce((sum, count) => sum + count, 0),
            items_status: itemsCount,
            payments_count: payments.length,
            latest_payment: payments[0] || null
          };
        })
      );

      return {
        success: true,
        message: 'Customer orders retrieved successfully',
        data: enrichedOrders
      };
    } catch (error) {
      logger.error('Failed to get customer orders:', error);
      throw error;
    }
  }

  /**
   * Get restaurant orders
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Restaurant orders
   */
  async getRestaurantOrders(restaurantId, options = {}) {
    try {
      const orders = await this.orderModel.findByRestaurantId(restaurantId, options);

      // Enrich orders with additional data
      const enrichedOrders = await Promise.all(
        orders.map(async (order) => {
          const items = await this.orderItemModel.getOrderItemsWithDetails(order.order_id);
          const itemsStatus = await this.orderItemModel.getItemsStatusCount(order.order_id);
          
          return {
            ...order,
            items,
            items_count: items.length,
            items_status: itemsStatus,
            preparation_estimate: await this.orderItemModel.getPreparationEstimate(order.order_id)
          };
        })
      );

      return {
        success: true,
        message: 'Restaurant orders retrieved successfully',
        data: enrichedOrders
      };
    } catch (error) {
      logger.error('Failed to get restaurant orders:', error);
      throw error;
    }
  }

  /**
   * Get pending orders for restaurant
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<Object>} Pending orders
   */
  async getPendingOrders(restaurantId) {
    try {
      const orders = await this.orderModel.getPendingOrders(restaurantId);

      const enrichedOrders = await Promise.all(
        orders.map(async (order) => {
          const items = await this.orderItemModel.getOrderItemsWithDetails(order.order_id);
          const prepEstimate = await this.orderItemModel.getPreparationEstimate(order.order_id);
          
          return {
            ...order,
            items,
            preparation_estimate: prepEstimate,
            items_ready: await this.orderItemModel.areAllItemsReady(order.order_id)
          };
        })
      );

      return {
        success: true,
        message: 'Pending orders retrieved successfully',
        data: enrichedOrders
      };
    } catch (error) {
      logger.error('Failed to get pending orders:', error);
      throw error;
    }
  }

  /**
   * Get active orders for customer
   * @param {string} customerId - Customer ID
   * @returns {Promise<Object>} Active orders
   */
  async getActiveOrders(customerId) {
    try {
      const orders = await this.orderModel.getActiveOrders(customerId);

      const enrichedOrders = await Promise.all(
        orders.map(async (order) => {
          const items = await this.orderItemModel.getOrderItemsWithDetails(order.order_id);
          const timeline = await this.orderModel.getStatusTimeline(order.order_id);
          
          return {
            ...order,
            items,
            timeline,
            items_status: await this.orderItemModel.getItemsStatusCount(order.order_id)
          };
        })
      );

      return {
        success: true,
        message: 'Active orders retrieved successfully',
        data: enrichedOrders
      };
    } catch (error) {
      logger.error('Failed to get active orders:', error);
      throw error;
    }
  }

  /**
   * Update order item status
   * @param {string} orderItemId - Order item ID
   * @param {string} newStatus - New status
   * @param {Object} metadata - Update metadata
   * @returns {Promise<Object>} Updated order item
   */
  async updateOrderItemStatus(orderItemId, newStatus, metadata = {}) {
    try {
      const item = await this.orderItemModel.findById(orderItemId);
      if (!item) {
        throw new Error('Order item not found');
      }

      // Update item status
      const updatedItem = await this.orderItemModel.updateStatus(orderItemId, newStatus, metadata);

      // Check if all items are ready and update order status if needed
      if (newStatus === 'ready') {
        const allReady = await this.orderItemModel.areAllItemsReady(item.order_id);
        if (allReady) {
          await this.orderModel.updateStatus(item.order_id, 'ready_for_pickup', {
            changed_by: 'restaurant',
            notes: 'All items are ready'
          });
        }
      }

      logger.info('Order item status updated', {
        order_item_id: orderItemId,
        new_status: newStatus
      });

      return {
        success: true,
        message: 'Order item status updated successfully',
        data: updatedItem
      };
    } catch (error) {
      logger.error('Order item status update failed:', error);
      throw error;
    }
  }

  /**
   * Get order statistics
   * @param {Object} filters - Statistics filters
   * @returns {Promise<Object>} Order statistics
   */
  async getOrderStatistics(filters = {}) {
    try {
      const orderStats = await this.orderModel.getStatistics(filters);
      const itemStats = await this.orderItemModel.getStatistics(filters);

      return {
        success: true,
        message: 'Order statistics retrieved successfully',
        data: {
          ...orderStats,
          items: itemStats
        }
      };
    } catch (error) {
      logger.error('Failed to get order statistics:', error);
      throw error;
    }
  }

  /**
   * Validate order data
   * @param {Object} orderData - Order data
   * @throws {Error} Validation errors
   */
  validateOrderData(orderData) {
    const requiredFields = ['customer_id', 'restaurant_id', 'order_type'];
    
    for (const field of requiredFields) {
      if (!orderData[field]) {
        throw new Error(`${field} is required`);
      }
    }

    // Validate order type
    const validOrderTypes = ['delivery', 'pickup', 'dine_in'];
    if (!validOrderTypes.includes(orderData.order_type)) {
      throw new Error('Invalid order type');
    }

    // Validate delivery address for delivery orders
    if (orderData.order_type === 'delivery') {
      if (!orderData.delivery_address_line_1 || !orderData.delivery_city || !orderData.delivery_postal_code) {
        throw new Error('Delivery address is required for delivery orders');
      }
    }

    // Validate payment method
    const validPaymentMethods = ['stripe', 'paypal', 'razorpay', 'cod'];
    if (orderData.payment_method && !validPaymentMethods.includes(orderData.payment_method)) {
      throw new Error('Invalid payment method');
    }
  }

  /**
   * Validate items data
   * @param {Array} itemsData - Items data
   * @throws {Error} Validation errors
   */
  validateItemsData(itemsData) {
    if (!Array.isArray(itemsData) || itemsData.length === 0) {
      throw new Error('Order must contain at least one item');
    }

    for (const item of itemsData) {
      if (!item.menu_item_id || !item.name || !item.price || !item.quantity) {
        throw new Error('Each item must have menu_item_id, name, price, and quantity');
      }

      if (item.quantity <= 0) {
        throw new Error('Item quantity must be greater than 0');
      }

      if (item.price <= 0) {
        throw new Error('Item price must be greater than 0');
      }
    }
  }

  /**
   * Calculate order totals
   * @param {Array} itemsData - Items data
   * @param {Object} orderData - Order data
   * @returns {Object} Calculated totals
   */
  calculateOrderTotals(itemsData, orderData) {
    const subtotal = itemsData.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    const deliveryCharge = orderData.order_type === 'delivery' ? 
      (orderData.delivery_charge || parseFloat(process.env.DEFAULT_DELIVERY_CHARGE) || 5.00) : 0;
    
    const serviceFee = subtotal * (parseFloat(process.env.SERVICE_FEE_PERCENTAGE) || 2.5) / 100;
    const taxAmount = subtotal * (parseFloat(process.env.TAX_RATE) || 8.0) / 100;
    
    const discountAmount = orderData.discount_amount || 0;
    const totalAmount = subtotal + deliveryCharge + serviceFee + taxAmount - discountAmount;

    return {
      subtotal,
      delivery_charge: deliveryCharge,
      service_fee: serviceFee,
      tax_amount: taxAmount,
      discount_amount: discountAmount,
      total_amount: totalAmount
    };
  }

  /**
   * Calculate estimated delivery time
   * @param {Object} order - Order data
   * @param {Object} prepEstimate - Preparation estimate
   * @returns {Date} Estimated delivery time
   */
  calculateEstimatedDeliveryTime(order, prepEstimate) {
    const now = moment();
    const prepTime = prepEstimate.estimated_minutes || 30;
    const deliveryTime = order.order_type === 'delivery' ? 30 : 0; // 30 mins for delivery
    
    return now.add(prepTime + deliveryTime, 'minutes').toDate();
  }

  /**
   * Check if status transition is valid
   * @param {string} fromStatus - Current status
   * @param {string} toStatus - New status
   * @returns {boolean} Valid transition
   */
  isValidStatusTransition(fromStatus, toStatus) {
    const validTransitions = {
      'pending': ['confirmed', 'cancelled'],
      'confirmed': ['preparing', 'cancelled'],
      'preparing': ['ready_for_pickup', 'cancelled'],
      'ready_for_pickup': ['out_for_delivery', 'cancelled'],
      'out_for_delivery': ['delivered'],
      'delivered': [],
      'cancelled': [],
      'refunded': []
    };

    return validTransitions[fromStatus]?.includes(toStatus) || false;
  }

  /**
   * Check if items status should be updated
   * @param {string} orderStatus - Order status
   * @returns {boolean} Should update items
   */
  shouldUpdateItemsStatus(orderStatus) {
    const statusesToUpdateItems = ['preparing', 'cancelled'];
    return statusesToUpdateItems.includes(orderStatus);
  }

  /**
   * Get items status for order status
   * @param {string} orderStatus - Order status
   * @returns {string} Items status
   */
  getItemsStatusForOrder(orderStatus) {
    const statusMap = {
      'preparing': 'preparing',
      'cancelled': 'cancelled'
    };
    return statusMap[orderStatus] || 'ordered';
  }

  /**
   * Handle status side effects
   * @param {Object} order - Order data
   * @param {string} newStatus - New status
   * @param {Object} metadata - Metadata
   * @returns {Promise<void>}
   */
  async handleStatusSideEffects(order, newStatus, metadata) {
    // This would trigger notifications, webhooks, etc.
    // For now, just log the side effect
    logger.info('Status side effect triggered', {
      order_id: order.order_id,
      new_status: newStatus,
      metadata
    });
  }

  /**
   * Check if order can be cancelled
   * @param {Object} order - Order data
   * @returns {boolean} Can cancel
   */
  canCancelOrder(order) {
    const cancellableStatuses = ['pending', 'confirmed', 'preparing'];
    return cancellableStatuses.includes(order.status);
  }

  /**
   * Process order refund
   * @param {Object} order - Order data
   * @param {number} refundAmount - Refund amount
   * @returns {Promise<void>}
   */
  async processOrderRefund(order, refundAmount) {
    try {
      const payments = await this.paymentModel.findByOrderId(order.order_id);
      
      for (const payment of payments) {
        if (payment.status === 'succeeded') {
          await this.paymentModel.processRefund(
            payment.payment_id,
            refundAmount || payment.net_amount,
            'Order cancelled',
            { order_id: order.order_id }
          );
        }
      }
    } catch (error) {
      logger.error('Failed to process order refund:', error);
      // Don't throw error - order cancellation should succeed even if refund fails
    }
  }
}

module.exports = OrderService;
