const MenuCategory = require('../models/MenuCategory');
const MenuItem = require('../models/MenuItem');
const logger = require('../utils/logger');
const GroqService = require('./groqService');

class MenuService {
  constructor() {
    this.categoryModel = new MenuCategory();
    this.itemModel = new MenuItem();
    this.groqService = new GroqService();
  }

  /**
   * Create a new menu category
   * @param {Object} categoryData - Category data
   * @returns {Promise<Object>} Creation result
   */
  async createCategory(categoryData) {
    try {
      // Validate required fields
      this.validateCategoryData(categoryData);

      // Check if category name already exists for this restaurant
      const existingCategories = await this.categoryModel.findByRestaurantId(categoryData.restaurant_id);
      const nameExists = existingCategories.some(cat => 
        cat.name.toLowerCase() === categoryData.name.toLowerCase()
      );

      if (nameExists) {
        throw new Error('Category with this name already exists for this restaurant');
      }

      // Create category
      const category = await this.categoryModel.create(categoryData);

      // Generate AI content if enabled
      if (process.env.ENABLE_CONTENT_GENERATION === 'true') {
        await this.categoryModel.generateAIContent(category, this.groqService);
      }

      logger.info('Menu category created successfully', {
        category_id: category.category_id,
        restaurant_id: category.restaurant_id,
        name: category.name
      });

      return {
        success: true,
        message: 'Menu category created successfully',
        data: category
      };
    } catch (error) {
      logger.error('Menu category creation failed:', error);
      throw error;
    }
  }

  /**
   * Create a new menu item
   * @param {Object} itemData - Menu item data
   * @returns {Promise<Object>} Creation result
   */
  async createMenuItem(itemData) {
    try {
      // Validate required fields
      this.validateItemData(itemData);

      // Verify category exists and belongs to the same restaurant
      const category = await this.categoryModel.findById(itemData.category_id);
      if (!category) {
        throw new Error('Menu category not found');
      }

      if (category.restaurant_id !== itemData.restaurant_id) {
        throw new Error('Category does not belong to this restaurant');
      }

      // Create menu item
      const item = await this.itemModel.create(itemData);

      // Generate AI content if enabled
      if (process.env.ENABLE_CONTENT_GENERATION === 'true') {
        await this.itemModel.generateAIContent(item, this.groqService);
      }

      logger.info('Menu item created successfully', {
        item_id: item.item_id,
        restaurant_id: item.restaurant_id,
        category_id: item.category_id,
        name: item.name,
        price: item.price
      });

      return {
        success: true,
        message: 'Menu item created successfully',
        data: item
      };
    } catch (error) {
      logger.error('Menu item creation failed:', error);
      throw error;
    }
  }

  /**
   * Get full menu for a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Full menu data
   */
  async getFullMenu(restaurantId, options = {}) {
    try {
      const { includeInactive = false, includeItemCount = true } = options;

      let categories;
      if (includeItemCount) {
        categories = await this.categoryModel.getCategoriesWithItemCounts(restaurantId, {
          includeInactive
        });
      } else {
        categories = await this.categoryModel.findByRestaurantId(restaurantId, {
          includeInactive
        });
      }

      // Get items for each category
      const menuWithItems = await Promise.all(
        categories.map(async (category) => {
          const items = await this.itemModel.findByCategoryId(category.category_id, {
            includeInactive,
            availableOnly: true
          });

          return {
            ...category,
            items
          };
        })
      );

      return {
        success: true,
        message: 'Full menu retrieved successfully',
        data: {
          restaurant_id: restaurantId,
          categories: menuWithItems,
          total_categories: categories.length,
          total_items: menuWithItems.reduce((sum, cat) => sum + cat.items.length, 0)
        }
      };
    } catch (error) {
      logger.error('Failed to get full menu:', error);
      throw error;
    }
  }

  /**
   * Get menu categories for a restaurant
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Categories data
   */
  async getCategories(restaurantId, options = {}) {
    try {
      const { includeInactive = false, includeItemCount = false } = options;

      let categories;
      if (includeItemCount) {
        categories = await this.categoryModel.getCategoriesWithItemCounts(restaurantId, {
          includeInactive
        });
      } else {
        categories = await this.categoryModel.findByRestaurantId(restaurantId, {
          includeInactive
        });
      }

      return {
        success: true,
        message: 'Menu categories retrieved successfully',
        data: categories
      };
    } catch (error) {
      logger.error('Failed to get menu categories:', error);
      throw error;
    }
  }

  /**
   * Get menu items for a category
   * @param {string} categoryId - Category ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Menu items data
   */
  async getCategoryItems(categoryId, options = {}) {
    try {
      const { includeInactive = false, availableOnly = true } = options;

      // Verify category exists
      const category = await this.categoryModel.findById(categoryId);
      if (!category) {
        throw new Error('Menu category not found');
      }

      const items = await this.itemModel.findByCategoryId(categoryId, {
        includeInactive,
        availableOnly
      });

      return {
        success: true,
        message: 'Menu items retrieved successfully',
        data: {
          category,
          items
        }
      };
    } catch (error) {
      logger.error('Failed to get category items:', error);
      throw error;
    }
  }

  /**
   * Update menu category
   * @param {string} categoryId - Category ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for authorization
   * @returns {Promise<Object>} Update result
   */
  async updateCategory(categoryId, updateData, userId) {
    try {
      // Get category to verify ownership
      const category = await this.categoryModel.findById(categoryId);
      if (!category) {
        throw new Error('Menu category not found');
      }

      // Verify user owns the restaurant (this would require checking restaurant ownership)
      // For now, we'll assume authorization is handled at the route level

      // Update category
      const updatedCategory = await this.categoryModel.update(categoryId, updateData);

      logger.info('Menu category updated', {
        category_id: categoryId,
        updated_by: userId
      });

      return {
        success: true,
        message: 'Menu category updated successfully',
        data: updatedCategory
      };
    } catch (error) {
      logger.error('Menu category update failed:', error);
      throw error;
    }
  }

  /**
   * Update menu item
   * @param {string} itemId - Item ID
   * @param {Object} updateData - Update data
   * @param {string} userId - User ID for authorization
   * @returns {Promise<Object>} Update result
   */
  async updateMenuItem(itemId, updateData, userId) {
    try {
      // Get item to verify ownership
      const item = await this.itemModel.findById(itemId);
      if (!item) {
        throw new Error('Menu item not found');
      }

      // Verify user owns the restaurant (this would require checking restaurant ownership)
      // For now, we'll assume authorization is handled at the route level

      // Update item
      const updatedItem = await this.itemModel.update(itemId, updateData);

      logger.info('Menu item updated', {
        item_id: itemId,
        updated_by: userId
      });

      return {
        success: true,
        message: 'Menu item updated successfully',
        data: updatedItem
      };
    } catch (error) {
      logger.error('Menu item update failed:', error);
      throw error;
    }
  }

  /**
   * Toggle category active status
   * @param {string} categoryId - Category ID
   * @param {boolean} isActive - Active status
   * @returns {Promise<Object>} Toggle result
   */
  async toggleCategoryStatus(categoryId, isActive) {
    try {
      const category = await this.categoryModel.toggleActive(categoryId, isActive);

      return {
        success: true,
        message: `Menu category ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: category
      };
    } catch (error) {
      logger.error('Category status toggle failed:', error);
      throw error;
    }
  }

  /**
   * Toggle item availability
   * @param {string} itemId - Item ID
   * @param {boolean} isAvailable - Availability status
   * @returns {Promise<Object>} Toggle result
   */
  async toggleItemAvailability(itemId, isAvailable) {
    try {
      const item = await this.itemModel.toggleAvailability(itemId, isAvailable);

      return {
        success: true,
        message: `Menu item ${isAvailable ? 'made available' : 'made unavailable'} successfully`,
        data: item
      };
    } catch (error) {
      logger.error('Item availability toggle failed:', error);
      throw error;
    }
  }

  /**
   * Reorder categories
   * @param {string} restaurantId - Restaurant ID
   * @param {Array} categoryOrders - Array of {category_id, display_order}
   * @returns {Promise<Object>} Reorder result
   */
  async reorderCategories(restaurantId, categoryOrders) {
    try {
      const updatedCategories = await this.categoryModel.reorderCategories(restaurantId, categoryOrders);

      return {
        success: true,
        message: 'Categories reordered successfully',
        data: updatedCategories
      };
    } catch (error) {
      logger.error('Category reordering failed:', error);
      throw error;
    }
  }

  /**
   * Reorder items within a category
   * @param {string} categoryId - Category ID
   * @param {Array} itemOrders - Array of {item_id, display_order}
   * @returns {Promise<Object>} Reorder result
   */
  async reorderItems(categoryId, itemOrders) {
    try {
      const updatedItems = await this.itemModel.reorderItems(categoryId, itemOrders);

      return {
        success: true,
        message: 'Menu items reordered successfully',
        data: updatedItems
      };
    } catch (error) {
      logger.error('Item reordering failed:', error);
      throw error;
    }
  }

  /**
   * Delete category
   * @param {string} categoryId - Category ID
   * @returns {Promise<Object>} Deletion result
   */
  async deleteCategory(categoryId) {
    try {
      const success = await this.categoryModel.delete(categoryId);

      if (!success) {
        throw new Error('Failed to delete category');
      }

      return {
        success: true,
        message: 'Menu category deleted successfully'
      };
    } catch (error) {
      logger.error('Category deletion failed:', error);
      throw error;
    }
  }

  /**
   * Delete menu item
   * @param {string} itemId - Item ID
   * @param {boolean} permanent - Permanent deletion flag
   * @returns {Promise<Object>} Deletion result
   */
  async deleteMenuItem(itemId, permanent = false) {
    try {
      let success;
      let message;

      if (permanent) {
        success = await this.itemModel.delete(itemId);
        message = 'Menu item permanently deleted';
      } else {
        success = await this.itemModel.softDelete(itemId);
        message = 'Menu item deleted';
      }

      if (!success) {
        throw new Error('Failed to delete menu item');
      }

      return {
        success: true,
        message
      };
    } catch (error) {
      logger.error('Menu item deletion failed:', error);
      throw error;
    }
  }

  /**
   * Search menu items
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} searchParams - Search parameters
   * @returns {Promise<Object>} Search results
   */
  async searchMenuItems(restaurantId, searchParams) {
    try {
      const items = await this.itemModel.searchItems(restaurantId, searchParams);

      return {
        success: true,
        message: 'Menu items search completed',
        data: items
      };
    } catch (error) {
      logger.error('Menu items search failed:', error);
      throw error;
    }
  }

  /**
   * Get popular items
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Popular items
   */
  async getPopularItems(restaurantId, options = {}) {
    try {
      const items = await this.itemModel.getPopularItems(restaurantId, options);

      return {
        success: true,
        message: 'Popular items retrieved successfully',
        data: items
      };
    } catch (error) {
      logger.error('Failed to get popular items:', error);
      throw error;
    }
  }

  /**
   * Get featured items
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Featured items
   */
  async getFeaturedItems(restaurantId, options = {}) {
    try {
      const items = await this.itemModel.getFeaturedItems(restaurantId, options);

      return {
        success: true,
        message: 'Featured items retrieved successfully',
        data: items
      };
    } catch (error) {
      logger.error('Failed to get featured items:', error);
      throw error;
    }
  }

  /**
   * Get dietary-restricted items
   * @param {string} restaurantId - Restaurant ID
   * @param {Object} dietaryOptions - Dietary options
   * @returns {Promise<Object>} Dietary items
   */
  async getDietaryItems(restaurantId, dietaryOptions) {
    try {
      const items = await this.itemModel.getDietaryItems(restaurantId, dietaryOptions);

      return {
        success: true,
        message: 'Dietary-restricted items retrieved successfully',
        data: items
      };
    } catch (error) {
      logger.error('Failed to get dietary items:', error);
      throw error;
    }
  }

  /**
   * Update item rating (called when a review is added)
   * @param {string} itemId - Item ID
   * @param {number} rating - New rating
   * @returns {Promise<Object>} Update result
   */
  async updateItemRating(itemId, rating) {
    try {
      // Get current item
      const item = await this.itemModel.findById(itemId);
      if (!item) {
        throw new Error('Menu item not found');
      }

      // Calculate new average rating
      const newAvgRating = ((item.avg_rating * item.review_count) + rating) / (item.review_count + 1);
      const newReviewCount = item.review_count + 1;

      const updatedItem = await this.itemModel.updateRating(itemId, newAvgRating, newReviewCount);

      return {
        success: true,
        message: 'Item rating updated successfully',
        data: updatedItem
      };
    } catch (error) {
      logger.error('Item rating update failed:', error);
      throw error;
    }
  }

  /**
   * Increment item order count (called when an order is placed)
   * @param {string} itemId - Item ID
   * @param {number} quantity - Order quantity
   * @returns {Promise<Object>} Update result
   */
  async incrementItemOrderCount(itemId, quantity = 1) {
    try {
      const item = await this.itemModel.incrementOrderCount(itemId, quantity);

      return {
        success: true,
        message: 'Item order count updated successfully',
        data: item
      };
    } catch (error) {
      logger.error('Item order count increment failed:', error);
      throw error;
    }
  }

  /**
   * Get menu statistics
   * @param {string} restaurantId - Restaurant ID
   * @returns {Promise<Object>} Menu statistics
   */
  async getMenuStatistics(restaurantId) {
    try {
      // Get categories count
      const categories = await this.categoryModel.findByRestaurantId(restaurantId);
      const activeCategories = categories.filter(cat => cat.is_active);

      // Get items count
      const items = await this.itemModel.findByRestaurantId(restaurantId, { availableOnly: true });
      const featuredItems = items.filter(item => item.is_featured);
      const vegetarianItems = items.filter(item => item.is_vegetarian);
      const veganItems = items.filter(item => item.is_vegan);

      // Calculate price ranges
      const prices = items.map(item => parseFloat(item.price));
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
      const avgPrice = prices.length > 0 ? prices.reduce((sum, price) => sum + price, 0) / prices.length : 0;

      return {
        success: true,
        message: 'Menu statistics retrieved successfully',
        data: {
          total_categories: categories.length,
          active_categories: activeCategories.length,
          total_items: items.length,
          featured_items: featuredItems.length,
          vegetarian_items: vegetarianItems.length,
          vegan_items: veganItems.length,
          price_range: {
            min: minPrice,
            max: maxPrice,
            average: avgPrice
          }
        }
      };
    } catch (error) {
      logger.error('Failed to get menu statistics:', error);
      throw error;
    }
  }

  /**
   * Validate category data
   * @param {Object} data - Category data
   * @throws {Error} Validation errors
   */
  validateCategoryData(data) {
    const requiredFields = ['restaurant_id', 'name'];
    
    for (const field of requiredFields) {
      if (!data[field]) {
        throw new Error(`${field} is required`);
      }
    }

    if (data.name && data.name.length < 2) {
      throw new Error('Category name must be at least 2 characters');
    }

    if (data.display_order && (data.display_order < 0 || !Number.isInteger(data.display_order))) {
      throw new Error('Display order must be a non-negative integer');
    }
  }

  /**
   * Validate item data
   * @param {Object} data - Item data
   * @throws {Error} Validation errors
   */
  validateItemData(data) {
    const requiredFields = ['restaurant_id', 'category_id', 'name', 'price'];
    
    for (const field of requiredFields) {
      if (!data[field]) {
        throw new Error(`${field} is required`);
      }
    }

    if (data.name && data.name.length < 2) {
      throw new Error('Item name must be at least 2 characters');
    }

    if (data.price && (data.price < 0 || !Number.isFinite(data.price))) {
      throw new Error('Price must be a positive number');
    }

    if (data.original_price && data.original_price < 0) {
      throw new Error('Original price must be a positive number');
    }

    if (data.discount_percentage && (data.discount_percentage < 0 || data.discount_percentage > 100)) {
      throw new Error('Discount percentage must be between 0 and 100');
    }

    if (data.calories && (data.calories < 0 || !Number.isInteger(data.calories))) {
      throw new Error('Calories must be a non-negative integer');
    }

    if (data.display_order && (data.display_order < 0 || !Number.isInteger(data.display_order))) {
      throw new Error('Display order must be a non-negative integer');
    }
  }
}

module.exports = MenuService;
