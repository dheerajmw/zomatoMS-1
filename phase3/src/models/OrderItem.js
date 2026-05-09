const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class OrderItem {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create order items for an order
   * @param {Array} itemsData - Array of order item data
   * @returns {Promise<Array>} Created order items
   */
  async createBatch(itemsData) {
    try {
      const items = itemsData.map(item => ({
        order_item_id: uuidv4(),
        order_id: item.order_id,
        menu_item_id: item.menu_item_id,
        restaurant_id: item.restaurant_id,
        item_name: item.name,
        item_description: item.description,
        item_image_url: item.image_url,
        item_price: item.price,
        category_name: item.category_name,
        quantity: item.quantity,
        unit_price: item.price,
        total_price: item.price * item.quantity,
        customizations: item.customizations || [],
        modifications: item.modifications || [],
        special_instructions: item.special_instructions,
        status: 'ordered',
        item_metadata: item.item_metadata || {}
      }));

      const createdItems = await this.db('order_items').insert(items).returning('*');
      
      logger.info('Order items created successfully', {
        order_id: itemsData[0].order_id,
        items_count: createdItems.length,
        total_amount: createdItems.reduce((sum, item) => sum + parseFloat(item.total_price), 0)
      });

      return createdItems;
    } catch (error) {
      logger.error('Error creating order items:', error);
      throw error;
    }
  }

  /**
   * Find order items by order ID
   * @param {string} orderId - Order ID
   * @returns {Promise<Array>} Order items
   */
  async findByOrderId(orderId) {
    try {
      const items = await this.db('order_items')
        .where({ order_id: orderId })
        .orderBy('created_at', 'asc');

      return items;
    } catch (error) {
      logger.error('Error finding order items by order ID:', error);
      throw error;
    }
  }

  /**
   * Find order item by ID
   * @param {string} orderItemId - Order item ID
   * @returns {Promise<Object|null>} Order item data or null
   */
  async findById(orderItemId) {
    try {
      const item = await this.db('order_items')
        .where({ order_item_id: orderItemId })
        .first();

      return item || null;
    } catch (error) {
      logger.error('Error finding order item by ID:', error);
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
  async updateStatus(orderItemId, newStatus, metadata = {}) {
    try {
      const updateData = {
        status: newStatus,
        updated_at: new Date()
      };

      // Add status-specific timestamps
      if (newStatus === 'preparing') {
        updateData.preparation_started_at = new Date();
      } else if (newStatus === 'ready') {
        updateData.ready_at = new Date();
      }

      const [item] = await this.db('order_items')
        .where({ order_item_id: orderItemId })
        .update(updateData)
        .returning('*');

      if (!item) {
        throw new Error('Order item not found');
      }

      logger.info('Order item status updated', {
        order_item_id: orderItemId,
        new_status: newStatus
      });

      return item;
    } catch (error) {
      logger.error('Error updating order item status:', error);
      throw error;
    }
  }

  /**
   * Update order items by order ID
   * @param {string} orderId - Order ID
   * @param {string} newStatus - New status
   * @returns {Promise<Array>} Updated order items
   */
  async updateStatusByOrderId(orderId, newStatus) {
    try {
      const updateData = {
        status: newStatus,
        updated_at: new Date()
      };

      // Add status-specific timestamps
      if (newStatus === 'preparing') {
        updateData.preparation_started_at = new Date();
      } else if (newStatus === 'ready') {
        updateData.ready_at = new Date();
      }

      const items = await this.db('order_items')
        .where({ order_id: orderId })
        .update(updateData)
        .returning('*');

      logger.info('Order items status updated by order ID', {
        order_id: orderId,
        new_status: newStatus,
        items_count: items.length
      });

      return items;
    } catch (error) {
      logger.error('Error updating order items by order ID:', error);
      throw error;
    }
  }

  /**
   * Get order items with menu item details
   * @param {string} orderId - Order ID
   * @returns {Promise<Array>} Order items with details
   */
  async getOrderItemsWithDetails(orderId) {
    try {
      const items = await this.db('order_items')
        .leftJoin('menu_items', 'order_items.menu_item_id', 'menu_items.item_id')
        .leftJoin('menu_categories', 'menu_items.category_id', 'menu_categories.category_id')
        .where({ 'order_items.order_id': orderId })
        .select(
          'order_items.*',
          'menu_items.description as current_description',
          'menu_items.image_url as current_image_url',
          'menu_items.is_available as current_availability',
          'menu_items.is_vegetarian',
          'menu_items.is_vegan',
          'menu_items.is_gluten_free',
          'menu_items.is_spicy',
          'menu_items.calories',
          'menu_items.prep_time',
          'menu_categories.name as category_name'
        )
        .orderBy('order_items.created_at', 'asc');

      return items;
    } catch (error) {
      logger.error('Error getting order items with details:', error);
      throw error;
    }
  }

  /**
   * Calculate order items total
   * @param {string} orderId - Order ID
   * @returns {Promise<number>} Total amount
   */
  async calculateOrderTotal(orderId) {
    try {
      const [{ total }] = await this.db('order_items')
        .where({ order_id: orderId })
        .sum('total_price as total');

      return parseFloat(total) || 0;
    } catch (error) {
      logger.error('Error calculating order total:', error);
      throw error;
    }
  }

  /**
   * Get order items count by status
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} Status counts
   */
  async getItemsStatusCount(orderId) {
    try {
      const statusCounts = await this.db('order_items')
        .where({ order_id: orderId })
        .select('status', this.db.raw('COUNT(*) as count'))
        .groupBy('status')
        .orderBy('count', 'desc');

      const result = {};
      statusCounts.forEach(item => {
        result[item.status] = parseInt(item.count);
      });

      return result;
    } catch (error) {
      logger.error('Error getting items status count:', error);
      throw error;
    }
  }

  /**
   * Check if all items are ready
   * @param {string} orderId - Order ID
   * @returns {Promise<boolean>} All items ready
   */
  async areAllItemsReady(orderId) {
    try {
      const [{ total_items, ready_items }] = await this.db('order_items')
        .where({ order_id: orderId })
        .select(
          this.db.raw('COUNT(*) as total_items'),
          this.db.raw('SUM(CASE WHEN status = \'ready\' THEN 1 ELSE 0 END) as ready_items')
        )
        .first();

      return parseInt(total_items) === parseInt(ready_items);
    } catch (error) {
      logger.error('Error checking if all items are ready:', error);
      throw error;
    }
  }

  /**
   * Get preparation time estimate
   * @param {string} orderId - Order ID
   * @returns {Promise<Object>} Preparation estimate
   */
  async getPreparationEstimate(orderId) {
    try {
      const items = await this.db('order_items')
        .leftJoin('menu_items', 'order_items.menu_item_id', 'menu_items.item_id')
        .where({ 'order_items.order_id': orderId })
        .select(
          'order_items.quantity',
          'menu_items.prep_time'
        );

      let totalPrepTime = 0;
      let maxPrepTime = 0;

      items.forEach(item => {
        if (item.prep_time) {
          // Parse prep time (e.g., "15-20 mins" -> 17.5)
          const avgTime = this.parsePrepTime(item.prep_time);
          totalPrepTime += avgTime * item.quantity;
          maxPrepTime = Math.max(maxPrepTime, avgTime);
        }
      });

      return {
        estimated_minutes: Math.max(totalPrepTime, maxPrepTime),
        max_item_prep_time: maxPrepTime,
        total_prep_time: totalPrepTime,
        items_count: items.length
      };
    } catch (error) {
      logger.error('Error getting preparation estimate:', error);
      throw error;
    }
  }

  /**
   * Parse preparation time string
   * @param {string} prepTime - Preparation time string
   * @returns {number} Average time in minutes
   */
  parsePrepTime(prepTime) {
    if (!prepTime) return 15; // Default 15 minutes

    // Extract numbers from string like "15-20 mins" or "around 25 mins"
    const numbers = prepTime.match(/\d+/g);
    if (!numbers) return 15;

    const times = numbers.map(n => parseInt(n));
    return times.reduce((sum, time) => sum + time, 0) / times.length;
  }

  /**
   * Cancel order items
   * @param {string} orderId - Order ID
   * @param {string} reason - Cancellation reason
   * @returns {Promise<Array>} Cancelled items
   */
  async cancelOrderItems(orderId, reason) {
    try {
      const items = await this.db('order_items')
        .where({ order_id: orderId })
        .update({
          status: 'cancelled',
          updated_at: new Date()
        })
        .returning('*');

      logger.info('Order items cancelled', {
        order_id: orderId,
        items_count: items.length,
        reason
      });

      return items;
    } catch (error) {
      logger.error('Error cancelling order items:', error);
      throw error;
    }
  }

  /**
   * Get popular items from orders
   * @param {Object} filters - Filters
   * @returns {Promise<Array>} Popular items
   */
  async getPopularItems(filters = {}) {
    try {
      const { restaurant_id, date_from, date_to, limit = 10 } = filters;

      let query = this.db('order_items')
        .leftJoin('menu_items', 'order_items.menu_item_id', 'menu_items.item_id')
        .select(
          'order_items.menu_item_id',
          'order_items.item_name',
          'order_items.item_image_url',
          this.db.raw('SUM(order_items.quantity) as total_quantity'),
          this.db.raw('SUM(order_items.total_price) as total_revenue'),
          this.db.raw('COUNT(DISTINCT order_items.order_id) as order_count')
        )
        .groupBy('order_items.menu_item_id', 'order_items.item_name', 'order_items.item_image_url');

      if (restaurant_id) {
        query = query.where('order_items.restaurant_id', restaurant_id);
      }

      if (date_from) {
        query = query.where('order_items.created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('order_items.created_at', '<=', date_to);
      }

      const items = await query
        .orderBy('total_quantity', 'desc')
        .orderBy('total_revenue', 'desc')
        .limit(limit);

      return items.map(item => ({
        ...item,
        total_quantity: parseInt(item.total_quantity),
        total_revenue: parseFloat(item.total_revenue),
        order_count: parseInt(item.order_count)
      }));
    } catch (error) {
      logger.error('Error getting popular items:', error);
      throw error;
    }
  }

  /**
   * Get order items statistics
   * @param {Object} filters - Filters
   * @returns {Promise<Object>} Statistics
   */
  async getStatistics(filters = {}) {
    try {
      const { restaurant_id, date_from, date_to } = filters;

      let query = this.db('order_items');

      if (restaurant_id) {
        query = query.where('restaurant_id', restaurant_id);
      }

      if (date_from) {
        query = query.where('created_at', '>=', date_from);
      }

      if (date_to) {
        query = query.where('created_at', '<=', date_to);
      }

      const stats = await query
        .select(
          this.db.raw('COUNT(*) as total_items'),
          this.db.raw('SUM(quantity) as total_quantity'),
          this.db.raw('SUM(total_price) as total_revenue'),
          this.db.raw('AVG(total_price) as average_item_price'),
          this.db.raw('AVG(quantity) as average_quantity')
        )
        .first();

      // Get status breakdown
      const statusBreakdown = await query.clone()
        .select('status', this.db.raw('COUNT(*) as count'))
        .groupBy('status')
        .orderBy('count', 'desc');

      return {
        ...stats,
        total_items: parseInt(stats.total_items) || 0,
        total_quantity: parseInt(stats.total_quantity) || 0,
        total_revenue: parseFloat(stats.total_revenue) || 0,
        average_item_price: parseFloat(stats.average_item_price) || 0,
        average_quantity: parseFloat(stats.average_quantity) || 0,
        status_breakdown: statusBreakdown
      };
    } catch (error) {
      logger.error('Error getting order items statistics:', error);
      throw error;
    }
  }

  /**
   * Update order item pricing (in case of price changes)
   * @param {string} orderItemId - Order item ID
   * @param {number} newPrice - New price
   * @returns {Promise<Object>} Updated order item
   */
  async updatePricing(orderItemId, newPrice) {
    try {
      const item = await this.findById(orderItemId);
      if (!item) {
        throw new Error('Order item not found');
      }

      const newTotalPrice = newPrice * item.quantity;
      
      const [updatedItem] = await this.db('order_items')
        .where({ order_item_id: orderItemId })
        .update({
          item_price: newPrice,
          unit_price: newPrice,
          total_price: newTotalPrice,
          updated_at: new Date()
        })
        .returning('*');

      logger.info('Order item pricing updated', {
        order_item_id: orderItemId,
        old_price: item.unit_price,
        new_price: newPrice,
        old_total: item.total_price,
        new_total: newTotalPrice
      });

      return updatedItem;
    } catch (error) {
      logger.error('Error updating order item pricing:', error);
      throw error;
    }
  }

  /**
   * Add special instructions to order item
   * @param {string} orderItemId - Order item ID
   * @param {string} instructions - Special instructions
   * @returns {Promise<Object>} Updated order item
   */
  async addSpecialInstructions(orderItemId, instructions) {
    try {
      const [updatedItem] = await this.db('order_items')
        .where({ order_item_id: orderItemId })
        .update({
          special_instructions: instructions,
          updated_at: new Date()
        })
        .returning('*');

      if (!updatedItem) {
        throw new Error('Order item not found');
      }

      logger.info('Special instructions added to order item', {
        order_item_id: orderItemId
      });

      return updatedItem;
    } catch (error) {
      logger.error('Error adding special instructions:', error);
      throw error;
    }
  }
}

module.exports = OrderItem;
