const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class MenuItem {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new menu item
   * @param {Object} itemData - Menu item data
   * @returns {Promise<Object>} Created menu item
   */
  async create(itemData) {
    try {
      const newItem = {
        item_id: uuidv4(),
        restaurant_id: itemData.restaurant_id,
        category_id: itemData.category_id,
        name: itemData.name,
        description: itemData.description || null,
        image_url: itemData.image_url || null,
        price: itemData.price,
        original_price: itemData.original_price || null,
        discount_percentage: itemData.discount_percentage || 0.00,
        is_available: itemData.is_available !== undefined ? itemData.is_available : true,
        is_featured: itemData.is_featured || false,
        is_vegetarian: itemData.is_vegetarian || false,
        is_vegan: itemData.is_vegan || false,
        is_gluten_free: itemData.is_gluten_free || false,
        is_spicy: itemData.is_spicy || false,
        prep_time: itemData.prep_time || null,
        serving_size: itemData.serving_size || null,
        calories: itemData.calories || null,
        allergens: itemData.allergens || [],
        dietary_info: itemData.dietary_info || {},
        display_order: itemData.display_order || 0,
        customization_options: itemData.customization_options || null,
        order_count: 0,
        avg_rating: 0.00,
        review_count: 0,
        ai_content_generated: false
      };

      const [item] = await this.db('menu_items').insert(newItem).returning('*');
      
      logger.info('Menu item created successfully', {
        item_id: item.item_id,
        restaurant_id: item.restaurant_id,
        category_id: item.category_id,
        name: item.name,
        price: item.price
      });

      return item;
    } catch (error) {
      logger.error('Error creating menu item:', error);
      throw error;
    }
  }

  /**
   * Find menu item by ID
   * @param {string} itemId - Menu item ID
   * @returns {Promise<Object|null>} Menu item data or null
   */
  async findById(itemId) {
    try {
      const item = await this.db('menu_items')
        .where({ item_id: itemId })
        .first();

      return item || null;
    } catch (error) {
      logger.error('Error finding menu item by ID:', error);
      throw error;
    }
  }

  /**
   * Find menu items by restaurant ID
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of menu items
   */
  async findByRestaurantId(restaurantId, options = {}) {
    try {
      const { 
        includeInactive = false, 
        featuredOnly = false,
        categoryId = null,
        availableOnly = true,
        vegetarianOnly = false,
        veganOnly = false,
        glutenFreeOnly = false
      } = options;

      let query = this.db('menu_items')
        .where({ restaurant_id: restaurantId });

      if (!includeInactive) {
        query = query.where({ is_active: true });
      }

      if (availableOnly) {
        query = query.where({ is_available: true });
      }

      if (featuredOnly) {
        query = query.where({ is_featured: true });
      }

      if (categoryId) {
        query = query.where({ category_id: categoryId });
      }

      if (vegetarianOnly) {
        query = query.where({ is_vegetarian: true });
      }

      if (veganOnly) {
        query = query.where({ is_vegan: true });
      }

      if (glutenFreeOnly) {
        query = query.where({ is_gluten_free: true });
      }

      const items = await query
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc');

      return items;
    } catch (error) {
      logger.error('Error finding menu items by restaurant ID:', error);
      throw error;
    }
  }

  /**
   * Find menu items by category ID
   * @param {string} categoryId - Category ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of menu items
   */
  async findByCategoryId(categoryId, options = {}) {
    try {
      const { includeInactive = false, availableOnly = true } = options;

      let query = this.db('menu_items')
        .where({ category_id: categoryId });

      if (!includeInactive) {
        query = query.where({ is_active: true });
      }

      if (availableOnly) {
        query = query.where({ is_available: true });
      }

      const items = await query
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc');

      return items;
    } catch (error) {
      logger.error('Error finding menu items by category ID:', error);
      throw error;
    }
  }

  /**
   * Update menu item information
   * @param {string} itemId - Menu item ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Updated menu item
   */
  async update(itemId, updateData) {
    try {
      // Remove fields that shouldn't be updated directly
      const { 
        item_id, 
        restaurant_id, 
        category_id, 
        created_at, 
        order_count,
        avg_rating,
        review_count,
        ...allowedUpdates 
      } = updateData;

      const [item] = await this.db('menu_items')
        .where({ item_id: itemId })
        .update({
          ...allowedUpdates,
          updated_at: new Date()
        })
        .returning('*');

      if (!item) {
        throw new Error('Menu item not found');
      }

      logger.info('Menu item updated successfully', {
        item_id: itemId,
        updated_fields: Object.keys(allowedUpdates)
      });

      return item;
    } catch (error) {
      logger.error('Error updating menu item:', error);
      throw error;
    }
  }

  /**
   * Toggle item availability
   * @param {string} itemId - Menu item ID
   * @param {boolean} isAvailable - Availability status
   * @returns {Promise<Object>} Updated menu item
   */
  async toggleAvailability(itemId, isAvailable) {
    try {
      const [item] = await this.db('menu_items')
        .where({ item_id: itemId })
        .update({
          is_available: isAvailable,
          updated_at: new Date()
        })
        .returning('*');

      if (!item) {
        throw new Error('Menu item not found');
      }

      logger.info('Menu item availability toggled', {
        item_id: itemId,
        is_available: isAvailable
      });

      return item;
    } catch (error) {
      logger.error('Error toggling menu item availability:', error);
      throw error;
    }
  }

  /**
   * Toggle item featured status
   * @param {string} itemId - Menu item ID
   * @param {boolean} isFeatured - Featured status
   * @returns {Promise<Object>} Updated menu item
   */
  async toggleFeatured(itemId, isFeatured) {
    try {
      const [item] = await this.db('menu_items')
        .where({ item_id: itemId })
        .update({
          is_featured: isFeatured,
          updated_at: new Date()
        })
        .returning('*');

      if (!item) {
        throw new Error('Menu item not found');
      }

      logger.info('Menu item featured status toggled', {
        item_id: itemId,
        is_featured: isFeatured
      });

      return item;
    } catch (error) {
      logger.error('Error toggling menu item featured status:', error);
      throw error;
    }
  }

  /**
   * Update item rating
   * @param {string} itemId - Menu item ID
   * @param {number} newRating - New rating
   * @param {number} reviewCount - New review count
   * @returns {Promise<Object>} Updated menu item
   */
  async updateRating(itemId, newRating, reviewCount) {
    try {
      const [item] = await this.db('menu_items')
        .where({ item_id: itemId })
        .update({
          avg_rating: newRating,
          review_count: reviewCount,
          updated_at: new Date()
        })
        .returning('*');

      if (!item) {
        throw new Error('Menu item not found');
      }

      logger.info('Menu item rating updated', {
        item_id: itemId,
        avg_rating: newRating,
        review_count: reviewCount
      });

      return item;
    } catch (error) {
      logger.error('Error updating menu item rating:', error);
      throw error;
    }
  }

  /**
   * Increment order count
   * @param {string} itemId - Menu item ID
   * @param {number} quantity - Order quantity
   * @returns {Promise<Object>} Updated menu item
   */
  async incrementOrderCount(itemId, quantity = 1) {
    try {
      const [item] = await this.db('menu_items')
        .where({ item_id: itemId })
        .increment('order_count', quantity)
        .returning('*');

      if (!item) {
        throw new Error('Menu item not found');
      }

      logger.debug('Menu item order count incremented', {
        item_id: itemId,
        quantity,
        new_count: item.order_count
      });

      return item;
    } catch (error) {
      logger.error('Error incrementing menu item order count:', error);
      throw error;
    }
  }

  /**
   * Reorder items within a category
   * @param {string} categoryId - Category ID
   * @param {Array} itemOrders - Array of {item_id, display_order}
   * @returns {Promise<Array>} Updated items
   */
  async reorderItems(categoryId, itemOrders) {
    try {
      const updatedItems = [];

      await this.db.transaction(async (trx) => {
        for (const order of itemOrders) {
          const [item] = await trx('menu_items')
            .where({ 
              item_id: order.item_id,
              category_id: categoryId
            })
            .update({
              display_order: order.display_order,
              updated_at: new Date()
            })
            .returning('*');

          if (item) {
            updatedItems.push(item);
          }
        }
      });

      logger.info('Menu items reordered successfully', {
        category_id: categoryId,
        items_count: updatedItems.length
      });

      return updatedItems;
    } catch (error) {
      logger.error('Error reordering menu items:', error);
      throw error;
    }
  }

  /**
   * Delete menu item (soft delete)
   * @param {string} itemId - Menu item ID
   * @returns {Promise<boolean>} Success status
   */
  async softDelete(itemId) {
    try {
      const result = await this.db('menu_items')
        .where({ item_id: itemId })
        .update({
          is_active: false,
          deleted_at: new Date(),
          updated_at: new Date()
        });

      const success = result > 0;

      if (success) {
        logger.info('Menu item soft deleted', { item_id: itemId });
      }

      return success;
    } catch (error) {
      logger.error('Error soft deleting menu item:', error);
      throw error;
    }
  }

  /**
   * Permanently delete menu item
   * @param {string} itemId - Menu item ID
   * @returns {Promise<boolean>} Success status
   */
  async delete(itemId) {
    try {
      const result = await this.db('menu_items')
        .where({ item_id: itemId })
        .del();

      const success = result > 0;

      if (success) {
        logger.info('Menu item permanently deleted', { item_id: itemId });
      }

      return success;
    } catch (error) {
      logger.error('Error deleting menu item:', error);
      throw error;
    }
  }

  /**
   * Search menu items within a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} searchParams - Search parameters
   * @returns {Promise<Array>} Matching items
   */
  async searchItems(restaurantId, searchParams) {
    try {
      const { 
        query, 
        categoryId, 
        minPrice, 
        maxPrice, 
        isVegetarian, 
        isVegan, 
        isGlutenFree,
        isSpicy,
        availableOnly = true 
      } = searchParams;

      let queryBuilder = this.db('menu_items')
        .where({ restaurant_id: restaurantId });

      if (availableOnly) {
        queryBuilder = queryBuilder.where({ is_available: true });
      }

      if (query) {
        queryBuilder = queryBuilder.where(function() {
          this.where('name', 'ilike', `%${query}%`)
            .orWhere('description', 'ilike', `%${query}%`);
        });
      }

      if (categoryId) {
        queryBuilder = queryBuilder.where({ category_id: categoryId });
      }

      if (minPrice !== undefined) {
        queryBuilder = queryBuilder.where('price', '>=', minPrice);
      }

      if (maxPrice !== undefined) {
        queryBuilder = queryBuilder.where('price', '<=', maxPrice);
      }

      if (isVegetarian !== undefined) {
        queryBuilder = queryBuilder.where({ is_vegetarian: isVegetarian });
      }

      if (isVegan !== undefined) {
        queryBuilder = queryBuilder.where({ is_vegan: isVegan });
      }

      if (isGlutenFree !== undefined) {
        queryBuilder = queryBuilder.where({ is_gluten_free: isGlutenFree });
      }

      if (isSpicy !== undefined) {
        queryBuilder = queryBuilder.where({ is_spicy: isSpicy });
      }

      const items = await queryBuilder
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc');

      return items;
    } catch (error) {
      logger.error('Error searching menu items:', error);
      throw error;
    }
  }

  /**
   * Get popular items for a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Popular items
   */
  async getPopularItems(restaurantId, options = {}) {
    try {
      const { limit = 10, categoryId = null } = options;

      let query = this.db('menu_items')
        .where({ 
          restaurant_id: restaurantId,
          is_available: true,
          is_active: true
        });

      if (categoryId) {
        query = query.where({ category_id: categoryId });
      }

      const items = await query
        .orderBy('order_count', 'desc')
        .orderBy('avg_rating', 'desc')
        .limit(limit);

      return items;
    } catch (error) {
      logger.error('Error getting popular menu items:', error);
      throw error;
    }
  }

  /**
   * Get featured items for a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Featured items
   */
  async getFeaturedItems(restaurantId, options = {}) {
    try {
      const { limit = 10, categoryId = null } = options;

      let query = this.db('menu_items')
        .where({ 
          restaurant_id: restaurantId,
          is_featured: true,
          is_available: true,
          is_active: true
        });

      if (categoryId) {
        query = query.where({ category_id: categoryId });
      }

      const items = await query
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc')
        .limit(limit);

      return items;
    } catch (error) {
      logger.error('Error getting featured menu items:', error);
      throw error;
    }
  }

  /**
   * Get items with dietary restrictions
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} dietaryOptions - Dietary options
   * @returns {Promise<Array>} Dietary-restricted items
   */
  async getDietaryItems(restaurantId, dietaryOptions) {
    try {
      const { vegetarian, vegan, glutenFree } = dietaryOptions;

      let query = this.db('menu_items')
        .where({ 
          restaurant_id: restaurantId,
          is_available: true,
          is_active: true
        });

      if (vegetarian) {
        query = query.where({ is_vegetarian: true });
      }

      if (vegan) {
        query = query.where({ is_vegan: true });
      }

      if (glutenFree) {
        query = query.where({ is_gluten_free: true });
      }

      const items = await query
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc');

      return items;
    } catch (error) {
      logger.error('Error getting dietary menu items:', error);
      throw error;
    }
  }

  /**
   * Generate AI content for menu item
   * @param {Object} item - Menu item data
   * @param {GroqService} groqService - Groq service instance
   * @returns {Promise<void>}
   */
  async generateAIContent(item, groqService) {
    if (!groqService.isAvailable()) {
      return;
    }

    try {
      const aiDescription = await groqService.generateRestaurantContent(
        {
          name: item.name,
          cuisineType: 'menu item',
          description: item.description,
          price: item.price
        },
        'description'
      );

      await this.update(item.item_id, {
        ai_description: aiDescription,
        ai_content_generated: true
      });

      logger.info('AI content generated for menu item', {
        item_id: item.item_id
      });
    } catch (error) {
      logger.error('AI content generation failed for menu item:', error);
      // Don't throw error - AI content is optional
    }
  }

  /**
   * Get item statistics
   * @param {string} itemId - Menu item ID
   * @returns {Promise<Object>} Item statistics
   */
  async getStatistics(itemId) {
    try {
      const item = await this.findById(itemId);
      if (!item) {
        throw new Error('Menu item not found');
      }

      // Get recent orders (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // This would require an orders table - for now return basic stats
      return {
        ...item,
        recent_orders: 0, // Would be calculated from orders table
        popularity_score: item.order_count * item.avg_rating
      };
    } catch (error) {
      logger.error('Error getting menu item statistics:', error);
      throw error;
    }
  }
}

module.exports = MenuItem;
