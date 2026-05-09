const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class MenuCategory {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new menu category
   * @param {Object} categoryData - Category data
   * @returns {Promise<Object>} Created category
   */
  async create(categoryData) {
    try {
      const newCategory = {
        category_id: uuidv4(),
        restaurant_id: categoryData.restaurant_id,
        name: categoryData.name,
        description: categoryData.description || null,
        image_url: categoryData.image_url || null,
        display_order: categoryData.display_order || 0,
        is_active: categoryData.is_active !== undefined ? categoryData.is_active : true,
        is_featured: categoryData.is_featured || false,
        ai_content_generated: false
      };

      const [category] = await this.db('menu_categories').insert(newCategory).returning('*');
      
      logger.info('Menu category created successfully', {
        category_id: category.category_id,
        restaurant_id: category.restaurant_id,
        name: category.name
      });

      return category;
    } catch (error) {
      logger.error('Error creating menu category:', error);
      throw error;
    }
  }

  /**
   * Find category by ID
   * @param {string} categoryId - Category ID
   * @returns {Promise<Object|null>} Category data or null
   */
  async findById(categoryId) {
    try {
      const category = await this.db('menu_categories')
        .where({ category_id: categoryId })
        .first();

      return category || null;
    } catch (error) {
      logger.error('Error finding menu category by ID:', error);
      throw error;
    }
  }

  /**
   * Find categories by restaurant ID
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Array of categories
   */
  async findByRestaurantId(restaurantId, options = {}) {
    try {
      const { includeInactive = false, featuredOnly = false } = options;

      let query = this.db('menu_categories')
        .where({ restaurant_id: restaurantId });

      if (!includeInactive) {
        query = query.where({ is_active: true });
      }

      if (featuredOnly) {
        query = query.where({ is_featured: true });
      }

      const categories = await query
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc');

      return categories;
    } catch (error) {
      logger.error('Error finding menu categories by restaurant ID:', error);
      throw error;
    }
  }

  /**
   * Update category information
   * @param {string} categoryId - Category ID
   * @param {Object} updateData - Update data
   * @returns {Promise<Object>} Updated category
   */
  async update(categoryId, updateData) {
    try {
      // Remove fields that shouldn't be updated directly
      const { category_id, restaurant_id, created_at, ...allowedUpdates } = updateData;

      const [category] = await this.db('menu_categories')
        .where({ category_id: categoryId })
        .update({
          ...allowedUpdates,
          updated_at: new Date()
        })
        .returning('*');

      if (!category) {
        throw new Error('Menu category not found');
      }

      logger.info('Menu category updated successfully', {
        category_id: categoryId,
        updated_fields: Object.keys(allowedUpdates)
      });

      return category;
    } catch (error) {
      logger.error('Error updating menu category:', error);
      throw error;
    }
  }

  /**
   * Toggle category active status
   * @param {string} categoryId - Category ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Updated category
   */
  async toggleActive(categoryId, isActive) {
    try {
      const [category] = await this.db('menu_categories')
        .where({ category_id: categoryId })
        .update({
          is_active: isActive,
          updated_at: new Date()
        })
        .returning('*');

      if (!category) {
        throw new Error('Menu category not found');
      }

      logger.info('Menu category active status toggled', {
        category_id: categoryId,
        is_active: isActive
      });

      return category;
    } catch (error) {
      logger.error('Error toggling menu category active status:', error);
      throw error;
    }
  }

  /**
   * Reorder categories
   * @param {string} restaurantId - Restaurant ID
   * @param {Array} categoryOrders - Array of {category_id, display_order}
   * @returns {Promise<Array>} Updated categories
   */
  async reorderCategories(restaurantId, categoryOrders) {
    try {
      const updatedCategories = [];

      await this.db.transaction(async (trx) => {
        for (const order of categoryOrders) {
          const [category] = await trx('menu_categories')
            .where({ 
              category_id: order.category_id,
              restaurant_id: restaurantId
            })
            .update({
              display_order: order.display_order,
              updated_at: new Date()
            })
            .returning('*');

          if (category) {
            updatedCategories.push(category);
          }
        }
      });

      logger.info('Menu categories reordered successfully', {
        restaurant_id: restaurantId,
        categories_count: updatedCategories.length
      });

      return updatedCategories;
    } catch (error) {
      logger.error('Error reordering menu categories:', error);
      throw error;
    }
  }

  /**
   * Delete category
   * @param {string} categoryId - Category ID
   * @returns {Promise<boolean>} Success status
   */
  async delete(categoryId) {
    try {
      // Check if category has menu items
      const [{ item_count }] = await this.db('menu_items')
        .where({ category_id: categoryId })
        .count('* as item_count');

      if (item_count > 0) {
        throw new Error('Cannot delete category with existing menu items');
      }

      const result = await this.db('menu_categories')
        .where({ category_id: categoryId })
        .del();

      const success = result > 0;

      if (success) {
        logger.info('Menu category deleted', { category_id: categoryId });
      }

      return success;
    } catch (error) {
      logger.error('Error deleting menu category:', error);
      throw error;
    }
  }

  /**
   * Get category with menu items count
   * @param {string} categoryId - Category ID
   * @returns {Promise<Object>} Category with items count
   */
  async getCategoryWithItemCount(categoryId) {
    try {
      const category = await this.findById(categoryId);
      if (!category) {
        throw new Error('Menu category not found');
      }

      const [{ items_count }] = await this.db('menu_items')
        .where({ 
          category_id: categoryId,
          is_available: true
        })
        .count('* as items_count');

      return {
        ...category,
        items_count: parseInt(items_count)
      };
    } catch (error) {
      logger.error('Error getting category with item count:', error);
      throw error;
    }
  }

  /**
   * Get all categories for a restaurant with item counts
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Array>} Categories with item counts
   */
  async getCategoriesWithItemCounts(restaurantId, options = {}) {
    try {
      const { includeInactive = false } = options;

      let query = this.db('menu_categories')
        .leftJoin('menu_items', function() {
          this.on('menu_items.category_id', '=', 'menu_categories.category_id')
            .andOn('menu_items.is_available', '=', this.db.raw('?', [true]));
        })
        .where({ 'menu_categories.restaurant_id': restaurantId });

      if (!includeInactive) {
        query = query.where({ 'menu_categories.is_active': true });
      }

      const categories = await query
        .select(
          'menu_categories.*',
          this.db.raw('COUNT(menu_items.item_id) as items_count')
        )
        .groupBy('menu_categories.category_id')
        .orderBy('menu_categories.display_order', 'asc')
        .orderBy('menu_categories.name', 'asc');

      return categories.map(category => ({
        ...category,
        items_count: parseInt(category.items_count)
      }));
    } catch (error) {
      logger.error('Error getting categories with item counts:', error);
      throw error;
    }
  }

  /**
   * Search categories within a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {string} query - Search query
   * @returns {Promise<Array>} Matching categories
   */
  async searchCategories(restaurantId, query) {
    try {
      const categories = await this.db('menu_categories')
        .where({ restaurant_id: restaurantId, is_active: true })
        .where(function() {
          this.where('name', 'ilike', `%${query}%`)
            .orWhere('description', 'ilike', `%${query}%`);
        })
        .orderBy('display_order', 'asc')
        .orderBy('name', 'asc');

      return categories;
    } catch (error) {
      logger.error('Error searching menu categories:', error);
      throw error;
    }
  }

  /**
   * Generate AI content for category
   * @param {Object} category - Category data
   * @param {GroqService} groqService - Groq service instance
   * @returns {Promise<void>}
   */
  async generateAIContent(category, groqService) {
    if (!groqService.isAvailable()) {
      return;
    }

    try {
      const aiDescription = await groqService.generateRestaurantContent(
        {
          name: category.name,
          cuisineType: 'menu category',
          description: category.description
        },
        'description'
      );

      await this.update(category.category_id, {
        ai_description: aiDescription,
        ai_content_generated: true
      });

      logger.info('AI content generated for menu category', {
        category_id: category.category_id
      });
    } catch (error) {
      logger.error('AI content generation failed for menu category:', error);
      // Don't throw error - AI content is optional
    }
  }
}

module.exports = MenuCategory;
