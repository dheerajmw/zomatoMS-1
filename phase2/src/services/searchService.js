const Restaurant = require('../models/Restaurant');
const MenuItem = require('../models/MenuItem');
const logger = require('../utils/logger');
const GroqService = require('./groqService');
const { getDB } = require('../database/connection');

class SearchService {
  constructor() {
    this.restaurantModel = new Restaurant();
    this.itemModel = new MenuItem();
    this.groqService = new GroqService();
    this.db = getDB();
  }

  /**
   * Perform comprehensive restaurant search
   * @param {Object} searchParams - Search parameters
   * @param {Object} userContext - User context for personalization
   * @returns {Promise<Object>} Search results
   */
  async searchRestaurants(searchParams, userContext = {}) {
    try {
      // Log the search for analytics
      await this.logSearch(searchParams, userContext);

      // Enhance search with AI if enabled
      let enhancedParams = searchParams;
      if (process.env.ENABLE_AI_RECOMMENDATIONS === 'true' && this.groqService.isAvailable()) {
        enhancedParams = await this.enhanceSearchWithAI(searchParams, userContext);
      }

      // Perform basic restaurant search
      const basicResults = await this.restaurantModel.search(enhancedParams);

      // Get additional data for each restaurant
      const enrichedResults = await this.enrichSearchResults(basicResults.restaurants, userContext);

      // Apply AI-powered ranking if enabled
      if (process.env.ENABLE_AI_RECOMMENDATIONS === 'true' && this.groqService.isAvailable()) {
        const rankedResults = await this.rankResultsWithAI(enrichedResults, userContext);
        return {
          ...basicResults,
          restaurants: rankedResults,
          ai_enhanced: true
        };
      }

      return {
        ...basicResults,
        restaurants: enrichedResults,
        ai_enhanced: false
      };
    } catch (error) {
      logger.error('Restaurant search failed:', error);
      throw error;
    }
  }

  /**
   * Search menu items across restaurants
   * @param {Object} searchParams - Search parameters
   * @param {Object} userContext - User context
   * @returns {Promise<Object>} Search results
   */
  async searchMenuItems(searchParams, userContext = {}) {
    try {
      const { query, restaurant_id, category_id, dietary_filters, price_range } = searchParams;

      let queryBuilder = this.db('menu_items')
        .leftJoin('restaurants', 'menu_items.restaurant_id', 'restaurants.restaurant_id')
        .leftJoin('menu_categories', 'menu_items.category_id', 'menu_categories.category_id')
        .where({
          'menu_items.is_available': true,
          'menu_items.is_active': true,
          'restaurants.is_active': true,
          'restaurants.is_verified': true
        });

      // Apply filters
      if (restaurant_id) {
        queryBuilder = queryBuilder.where('menu_items.restaurant_id', restaurant_id);
      }

      if (category_id) {
        queryBuilder = queryBuilder.where('menu_items.category_id', category_id);
      }

      if (query) {
        queryBuilder = queryBuilder.where(function() {
          this.where('menu_items.name', 'ilike', `%${query}%`)
            .orWhere('menu_items.description', 'ilike', `%${query}%`)
            .orWhere('restaurants.name', 'ilike', `%${query}%`);
        });
      }

      // Apply dietary filters
      if (dietary_filters) {
        if (dietary_filters.vegetarian) {
          queryBuilder = queryBuilder.where('menu_items.is_vegetarian', true);
        }
        if (dietary_filters.vegan) {
          queryBuilder = queryBuilder.where('menu_items.is_vegan', true);
        }
        if (dietary_filters.gluten_free) {
          queryBuilder = queryBuilder.where('menu_items.is_gluten_free', true);
        }
      }

      // Apply price range
      if (price_range) {
        if (price_range.min) {
          queryBuilder = queryBuilder.where('menu_items.price', '>=', price_range.min);
        }
        if (price_range.max) {
          queryBuilder = queryBuilder.where('menu_items.price', '<=', price_range.max);
        }
      }

      // Get total count
      const totalQuery = queryBuilder.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply pagination
      const page = parseInt(searchParams.page) || 1;
      const limit = parseInt(searchParams.limit) || 20;
      const sortBy = searchParams.sort_by || 'popularity';
      const sortOrder = searchParams.sort_order || 'desc';

      // Apply sorting
      switch (sortBy) {
        case 'price':
          queryBuilder = queryBuilder.orderBy('menu_items.price', sortOrder);
          break;
        case 'rating':
          queryBuilder = queryBuilder.orderBy('menu_items.avg_rating', sortOrder);
          break;
        case 'name':
          queryBuilder = queryBuilder.orderBy('menu_items.name', sortOrder);
          break;
        case 'popularity':
        default:
          queryBuilder = queryBuilder.orderBy('menu_items.order_count', sortOrder);
          break;
      }

      const items = await queryBuilder
        .select(
          'menu_items.*',
          'restaurants.name as restaurant_name',
          'restaurants.slug as restaurant_slug',
          'restaurants.rating as restaurant_rating',
          'restaurants.delivery_radius',
          'restaurants.min_order_amount',
          'restaurants.delivery_charge',
          'menu_categories.name as category_name'
        )
        .limit(limit)
        .offset((page - 1) * limit);

      // Enrich results with additional data
      const enrichedItems = await this.enrichMenuItemResults(items, userContext);

      return {
        success: true,
        message: 'Menu items search completed',
        data: {
          items: enrichedItems,
          pagination: {
            page,
            limit,
            total: parseInt(total),
            totalPages: Math.ceil(total / limit)
          }
        }
      };
    } catch (error) {
      logger.error('Menu items search failed:', error);
      throw error;
    }
  }

  /**
   * Get restaurant recommendations
   * @param {Object} userPreferences - User preferences
   * @param {Object} context - Additional context
   * @returns {Promise<Object>} Recommendations
   */
  async getRecommendations(userPreferences, context = {}) {
    try {
      // Get available restaurants
      const availableRestaurants = await this.getAvailableRestaurants(context);

      // Use AI for recommendations if available
      if (process.env.ENABLE_AI_RECOMMENDATIONS === 'true' && this.groqService.isAvailable()) {
        const aiRecommendations = await this.groqService.generateRestaurantRecommendations(
          userPreferences,
          availableRestaurants
        );

        // Get full restaurant data for recommendations
        const recommendedRestaurants = await Promise.all(
          aiRecommendations.recommendations.map(async (rec) => {
            const restaurant = await this.restaurantModel.findById(rec.restaurant.restaurant_id);
            return {
              ...restaurant,
              reason: rec.reason,
              confidence: rec.confidence
            };
          })
        );

        return {
          success: true,
          message: 'AI-powered recommendations generated',
          data: {
            recommendations: recommendedRestaurants,
            explanation: aiRecommendations.explanation,
            ai_generated: true
          }
        };
      }

      // Fallback to basic recommendations
      const basicRecommendations = this.getBasicRecommendations(userPreferences, availableRestaurants);

      return {
        success: true,
        message: 'Recommendations generated',
        data: {
          recommendations: basicRecommendations,
          explanation: 'Based on your preferences and popular restaurants',
          ai_generated: false
        }
      };
    } catch (error) {
      logger.error('Recommendation generation failed:', error);
      throw error;
    }
  }

  /**
   * Get trending restaurants
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Trending restaurants
   */
  async getTrendingRestaurants(options = {}) {
    try {
      const { limit = 10, city, cuisine_type, time_period = 'week' } = options;

      let queryBuilder = this.db('restaurants')
        .where({
          is_active: true,
          is_verified: true
        });

      if (city) {
        queryBuilder = queryBuilder.where('city', 'ilike', `%${city}%`);
      }

      if (cuisine_type) {
        queryBuilder = queryBuilder.where('cuisine_type', 'ilike', `%${cuisine_type}%`);
      }

      // Calculate trending score based on recent activity
      // This is a simplified version - in production, you'd use more sophisticated metrics
      const restaurants = await queryBuilder
        .select('*')
        .orderBy('rating', 'desc')
        .orderBy('review_count', 'desc')
        .limit(limit);

      // Enrich with additional data
      const enrichedRestaurants = await this.enrichSearchResults(restaurants);

      return {
        success: true,
        message: 'Trending restaurants retrieved successfully',
        data: enrichedRestaurants
      };
    } catch (error) {
      logger.error('Failed to get trending restaurants:', error);
      throw error;
    }
  }

  /**
   * Get nearby restaurants
   * @param {number} latitude - User latitude
   * @param {number} longitude - User longitude
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Nearby restaurants
   */
  async getNearbyRestaurants(latitude, longitude, options = {}) {
    try {
      const { radius = 10, limit = 20, cuisine_type } = options;

      let queryBuilder = this.db('restaurants')
        .where({
          is_active: true,
          is_verified: true
        })
        .whereRaw(`
          ST_DWithin(
            ST_MakePoint(longitude, latitude)::geography,
            ST_MakePoint(?, ?)::geography,
            ?
          )
        `, [longitude, latitude, radius * 1000]); // Convert km to meters

      if (cuisine_type) {
        queryBuilder = queryBuilder.where('cuisine_type', 'ilike', `%${cuisine_type}%`);
      }

      const restaurants = await queryBuilder
        .select(
          '*',
          this.db.raw(`
            ST_Distance(
              ST_MakePoint(longitude, latitude)::geography,
              ST_MakePoint(?, ?)::geography
            ) / 1000 as distance_km
          `, [longitude, latitude])
        )
        .orderBy('distance_km', 'asc')
        .orderBy('rating', 'desc')
        .limit(limit);

      // Enrich with additional data
      const enrichedRestaurants = await this.enrichSearchResults(restaurants);

      return {
        success: true,
        message: 'Nearby restaurants retrieved successfully',
        data: enrichedRestaurants
      };
    } catch (error) {
      logger.error('Failed to get nearby restaurants:', error);
      throw error;
    }
  }

  /**
   * Enhance search with AI
   * @param {Object} searchParams - Original search parameters
   * @param {Object} userContext - User context
   * @returns {Promise<Object>} Enhanced search parameters
   */
  async enhanceSearchWithAI(searchParams, userContext) {
    try {
      if (!searchParams.query) {
        return searchParams;
      }

      const enhancement = await this.groqService.enhanceFoodSearch(searchParams.query, userContext);

      // Merge AI-enhanced parameters with original
      const enhancedParams = {
        ...searchParams,
        ...enhancement.filters
      };

      logger.info('Search enhanced with AI', {
        original_query: searchParams.query,
        enhanced_terms: enhancement.searchTerms
      });

      return enhancedParams;
    } catch (error) {
      logger.error('AI search enhancement failed:', error);
      return searchParams; // Return original params if AI fails
    }
  }

  /**
   * Enrich search results with additional data
   * @param {Array} restaurants - Restaurant results
   * @param {Object} userContext - User context
   * @returns {Promise<Array>} Enriched results
   */
  async enrichSearchResults(restaurants, userContext = {}) {
    try {
      const enrichedResults = await Promise.all(
        restaurants.map(async (restaurant) => {
          // Get menu items count
          const [{ menu_items_count }] = await this.db('menu_items')
            .where({ 
              restaurant_id: restaurant.restaurant_id,
              is_available: true,
              is_active: true
            })
            .count('* as menu_items_count');

          // Get popular items
          const popularItems = await this.itemModel.getPopularItems(restaurant.restaurant_id, { limit: 3 });

          // Check if user has favorited this restaurant
          let is_favorited = false;
          if (userContext.user_id) {
            const [{ favorite_count }] = await this.db('favorites')
              .where({
                user_id: userContext.user_id,
                restaurant_id: restaurant.restaurant_id
              })
              .count('* as favorite_count');
            is_favorited = favorite_count > 0;
          }

          return {
            ...restaurant,
            menu_items_count: parseInt(menu_items_count),
            popular_items: popularItems,
            is_favorited,
            distance: restaurant.distance_km || null
          };
        })
      );

      return enrichedResults;
    } catch (error) {
      logger.error('Failed to enrich search results:', error);
      return restaurants; // Return original results if enrichment fails
    }
  }

  /**
   * Enrich menu item results
   * @param {Array} items - Menu item results
   * @param {Object} userContext - User context
   * @returns {Promise<Array>} Enriched results
   */
  async enrichMenuItemResults(items, userContext = {}) {
    try {
      return items.map(item => ({
        ...item,
        price: parseFloat(item.price),
        original_price: item.original_price ? parseFloat(item.original_price) : null,
        discount_percentage: item.discount_percentage ? parseFloat(item.discount_percentage) : 0,
        avg_rating: item.avg_rating ? parseFloat(item.avg_rating) : 0,
        order_count: parseInt(item.order_count),
        review_count: parseInt(item.review_count),
        calories: item.calories ? parseInt(item.calories) : null,
        display_order: parseInt(item.display_order)
      }));
    } catch (error) {
      logger.error('Failed to enrich menu item results:', error);
      return items;
    }
  }

  /**
   * Rank results with AI
   * @param {Array} results - Search results
   * @param {Object} userContext - User context
   * @returns {Promise<Array>} Ranked results
   */
  async rankResultsWithAI(results, userContext) {
    try {
      // This is a simplified AI ranking
      // In production, you'd use more sophisticated ranking algorithms
      return results.sort((a, b) => {
        // Calculate a score based on multiple factors
        const scoreA = this.calculateRestaurantScore(a, userContext);
        const scoreB = this.calculateRestaurantScore(b, userContext);
        
        return scoreB - scoreA;
      });
    } catch (error) {
      logger.error('AI ranking failed:', error);
      return results;
    }
  }

  /**
   * Calculate restaurant score for ranking
   * @param {Object} restaurant - Restaurant data
   * @param {Object} userContext - User context
   * @returns {number} Score
   */
  calculateRestaurantScore(restaurant, userContext) {
    let score = 0;

    // Base score from rating
    score += restaurant.rating * 20;

    // Bonus for review count (popularity)
    score += Math.min(restaurant.review_count / 10, 10);

    // Bonus for featured status
    if (restaurant.is_featured) score += 5;

    // Bonus for menu items
    score += Math.min(restaurant.menu_items_count / 5, 10);

    // Bonus for user favorites
    if (restaurant.is_favorited) score += 15;

    // Distance penalty (if available)
    if (restaurant.distance_km) {
      score -= Math.min(restaurant.distance_km * 2, 20);
    }

    return score;
  }

  /**
   * Get available restaurants
   * @param {Object} context - Query context
   * @returns {Promise<Array>} Available restaurants
   */
  async getAvailableRestaurants(context = {}) {
    try {
      const { city, cuisine_type, limit = 50 } = context;

      let queryBuilder = this.db('restaurants')
        .where({
          is_active: true,
          is_verified: true
        });

      if (city) {
        queryBuilder = queryBuilder.where('city', 'ilike', `%${city}%`);
      }

      if (cuisine_type) {
        queryBuilder = queryBuilder.where('cuisine_type', 'ilike', `%${cuisine_type}%`);
      }

      const restaurants = await queryBuilder
        .select('*')
        .orderBy('rating', 'desc')
        .limit(limit);

      return restaurants;
    } catch (error) {
      logger.error('Failed to get available restaurants:', error);
      return [];
    }
  }

  /**
   * Get basic recommendations (fallback)
   * @param {Object} userPreferences - User preferences
   * @param {Array} availableRestaurants - Available restaurants
   * @returns {Array} Basic recommendations
   */
  getBasicRecommendations(userPreferences, availableRestaurants) {
    // Simple recommendation logic based on preferences
    let recommendations = [...availableRestaurants];

    // Filter by cuisine preference
    if (userPreferences.cuisinePreferences && userPreferences.cuisinePreferences.length > 0) {
      recommendations = recommendations.filter(restaurant =>
        userPreferences.cuisinePreferences.some(pref =>
          restaurant.cuisine_type.toLowerCase().includes(pref.toLowerCase())
        )
      );
    }

    // Filter by rating preference
    if (userPreferences.minRating) {
      recommendations = recommendations.filter(restaurant =>
        restaurant.rating >= userPreferences.minRating
      );
    }

    // Sort by rating and review count
    recommendations.sort((a, b) => {
      const scoreA = a.rating + (a.review_count / 100);
      const scoreB = b.rating + (b.review_count / 100);
      return scoreB - scoreA;
    });

    // Return top 10 with reasons
    return recommendations.slice(0, 10).map(restaurant => ({
      ...restaurant,
      reason: `Highly rated ${restaurant.cuisine_type} restaurant`,
      confidence: 0.8
    }));
  }

  /**
   * Log search for analytics
   * @param {Object} searchParams - Search parameters
   * @param {Object} userContext - User context
   * @returns {Promise<void>}
   */
  async logSearch(searchParams, userContext) {
    try {
      const searchLog = {
        log_id: require('uuid').v4(),
        user_id: userContext.user_id || null,
        search_query: searchParams.query || '',
        search_type: this.determineSearchType(searchParams),
        search_filters: {
          cuisine_type: searchParams.cuisine_type,
          city: searchParams.city,
          min_rating: searchParams.min_rating,
          max_rating: searchParams.max_rating,
          price_range: searchParams.price_range,
          dietary_filters: searchParams.dietary_filters
        },
        search_location: {
          latitude: searchParams.latitude,
          longitude: searchParams.longitude,
          radius: searchParams.radius
        },
        ai_enhanced: process.env.ENABLE_AI_RECOMMENDATIONS === 'true',
        session_id: userContext.session_id || null,
        ip_address: userContext.ip_address || null,
        user_agent: userContext.user_agent || null,
        created_at: new Date()
      };

      await this.db('search_logs').insert(searchLog);
    } catch (error) {
      logger.error('Failed to log search:', error);
      // Don't throw error - logging is not critical
    }
  }

  /**
   * Determine search type
   * @param {Object} searchParams - Search parameters
   * @returns {string} Search type
   */
  determineSearchType(searchParams) {
    if (searchParams.latitude && searchParams.longitude) {
      return 'location';
    } else if (searchParams.cuisine_type) {
      return 'cuisine';
    } else if (searchParams.query) {
      return 'text';
    } else {
      return 'browse';
    }
  }

  /**
   * Get search analytics
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Search analytics
   */
  async getSearchAnalytics(options = {}) {
    try {
      const { start_date, end_date, limit = 100 } = options;

      let queryBuilder = this.db('search_logs');

      if (start_date) {
        queryBuilder = queryBuilder.where('created_at', '>=', start_date);
      }

      if (end_date) {
        queryBuilder = queryBuilder.where('created_at', '<=', end_date);
      }

      const analytics = await queryBuilder
        .select(
          'search_query',
          'search_type',
          this.db.raw('COUNT(*) as search_count'),
          this.db.raw('AVG(results_count) as avg_results')
        )
        .groupBy('search_query', 'search_type')
        .orderBy('search_count', 'desc')
        .limit(limit);

      return {
        success: true,
        message: 'Search analytics retrieved successfully',
        data: analytics
      };
    } catch (error) {
      logger.error('Failed to get search analytics:', error);
      throw error;
    }
  }
}

module.exports = SearchService;
