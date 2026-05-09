const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class DataImportService {
  constructor() {
    this.restaurants = [];
    this.processedCount = 0;
    this.errorCount = 0;
  }

  /**
   * Import Zomato restaurant data from CSV file
   * @param {string} csvFilePath - Path to the CSV file
   * @returns {Promise<Object>} Import results
   */
  async importZomatoData(csvFilePath) {
    try {
      logger.info('Starting Zomato data import', { csvFilePath });
      
      const results = {
        total: 0,
        imported: 0,
        skipped: 0,
        errors: []
      };

      return new Promise((resolve, reject) => {
        const restaurants = [];
        
        fs.createReadStream(csvFilePath)
          .pipe(csv())
          .on('data', (row) => {
            try {
              const restaurant = this.parseRestaurantRow(row);
              if (restaurant) {
                restaurants.push(restaurant);
              }
              results.total++;
            } catch (error) {
              results.errors.push({
                row: results.total,
                error: error.message,
                data: row
              });
              results.skipped++;
            }
          })
          .on('end', async () => {
            try {
              logger.info(`Parsed ${restaurants.length} restaurants from CSV`);
              
              // Import restaurants in batches
              const batchSize = 100;
              for (let i = 0; i < restaurants.length; i += batchSize) {
                const batch = restaurants.slice(i, i + batchSize);
                const batchResults = await this.importRestaurantBatch(batch);
                results.imported += batchResults.imported;
                results.skipped += batchResults.skipped;
                
                logger.info(`Processed batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(restaurants.length / batchSize)}`);
              }
              
              logger.info('Zomato data import completed', results);
              resolve(results);
            } catch (error) {
              logger.error('Error during batch import:', error);
              reject(error);
            }
          })
          .on('error', (error) => {
            logger.error('Error reading CSV file:', error);
            reject(error);
          });
      });
    } catch (error) {
      logger.error('Error importing Zomato data:', error);
      throw error;
    }
  }

  /**
   * Parse a single restaurant row from CSV
   * @param {Object} row - CSV row data
   * @returns {Object|null} Parsed restaurant data
   */
  parseRestaurantRow(row) {
    try {
      // Skip rows with missing essential data
      if (!row.name || !row.location) {
        return null;
      }

      // Parse rating
      let rating = 0;
      if (row.rate && row.rate !== '-' && row.rate !== 'NEW') {
        const ratingMatch = row.rate.match(/(\d+\.?\d*)/);
        if (ratingMatch) {
          rating = parseFloat(ratingMatch[1]);
        }
      }

      // Parse cost
      let costForTwo = 0;
      if (row['approx_cost(for two people)']) {
        const costStr = row['approx_cost(for two people)'].toString().replace(/[^\d]/g, '');
        if (costStr) {
          costForTwo = parseInt(costStr);
        }
      }

      // Parse votes
      let votes = 0;
      if (row.votes && row.votes !== '-') {
        votes = parseInt(row.votes) || 0;
      }

      // Parse cuisines
      let cuisines = [];
      if (row.cuisines) {
        cuisines = row.cuisines.split(',').map(c => c.trim()).filter(c => c);
      }

      // Parse restaurant type
      let restaurantType = 'Casual Dining';
      if (row.rest_type) {
        restaurantType = row.rest_type.split(',')[0].trim();
      }

      // Parse online ordering and table booking
      const onlineOrder = row.online_order === 'Yes';
      const bookTable = row.book_table === 'Yes';

      // Parse listed in type
      let listedInType = 'Dine-out';
      if (row['listed_in(type)']) {
        listedInType = row['listed_in(type)'];
      }

      // Create restaurant object
      const restaurant = {
        restaurant_id: uuidv4(),
        name: row.name.trim(),
        description: this.generateDescription(row),
        address: row.address || '',
        city: row['listed_in(city)'] || row.location || '',
        state: 'Karnataka', // Default since most are Bangalore
        country: 'India',
        postal_code: this.extractPostalCode(row.address || ''),
        latitude: null, // Would need geocoding
        longitude: null, // Would need geocoding
        phone: row.phone || '',
        email: '',
        website: row.url || '',
        cuisine_type: cuisines.join(', '),
        price_range: this.determinePriceRange(costForTwo),
        average_cost_for_two: costForTwo,
        rating: rating,
        total_reviews: votes,
        opening_hours: '10:00-23:00', // Default hours
        delivery_radius_km: 10,
        min_delivery_amount: 100,
        delivery_fee: 30,
        estimated_delivery_time: 45,
        status: 'active',
        featured: rating >= 4.0,
        verified: votes >= 50,
        online_ordering: onlineOrder,
        table_booking: bookTable,
        restaurant_type: restaurantType,
        specialties: row.dish_liked ? row.dish_liked.split(',').map(d => d.trim()).filter(d => d) : [],
        listed_in_type: listedInType,
        location_area: row.location || '',
        image_url: '', // Would need image scraping
        cover_image_url: '',
        logo_url: '',
        social_media: {},
        seo_title: `${row.name} - ${cuisines.join(', ')} in ${row.location || row['listed_in(city)']}`,
        seo_description: this.generateSEODescription(row, cuisines),
        seo_keywords: this.generateSEOKeywords(row.name, cuisines, row.location),
        is_active: true,
        created_at: new Date(),
        updated_at: new Date()
      };

      return restaurant;
    } catch (error) {
      logger.error('Error parsing restaurant row:', error);
      return null;
    }
  }

  /**
   * Import a batch of restaurants
   * @param {Array} restaurants - Array of restaurant objects
   * @returns {Promise<Object>} Batch import results
   */
  async importRestaurantBatch(restaurants) {
    try {
      const results = {
        imported: 0,
        skipped: 0
      };

      // This would integrate with your Restaurant model
      // For now, we'll just simulate the import
      for (const restaurant of restaurants) {
        try {
          // Check if restaurant already exists (by name and location)
          const exists = await this.checkRestaurantExists(restaurant.name, restaurant.location_area);
          
          if (!exists) {
            // Create restaurant
            await this.createRestaurant(restaurant);
            results.imported++;
          } else {
            results.skipped++;
          }
        } catch (error) {
          logger.error('Error importing restaurant:', { name: restaurant.name, error: error.message });
          results.skipped++;
        }
      }

      return results;
    } catch (error) {
      logger.error('Error importing restaurant batch:', error);
      throw error;
    }
  }

  /**
   * Check if restaurant already exists
   * @param {string} name - Restaurant name
   * @param {string} location - Location
   * @returns {Promise<boolean>} Whether restaurant exists
   */
  async checkRestaurantExists(name, location) {
    try {
      // This would query your database
      // For now, return false to allow all imports
      return false;
    } catch (error) {
      logger.error('Error checking restaurant existence:', error);
      return false;
    }
  }

  /**
   * Create restaurant in database
   * @param {Object} restaurant - Restaurant object
   * @returns {Promise<Object>} Created restaurant
   */
  async createRestaurant(restaurant) {
    try {
      // This would use your Restaurant model
      // For now, just log the creation
      logger.debug('Creating restaurant:', {
        name: restaurant.name,
        location: restaurant.location_area,
        cuisine: restaurant.cuisine_type
      });
      
      return restaurant;
    } catch (error) {
      logger.error('Error creating restaurant:', error);
      throw error;
    }
  }

  /**
   * Generate restaurant description
   * @param {Object} row - CSV row data
   * @returns {string} Description
   */
  generateDescription(row) {
    const cuisines = row.cuisines ? row.cuisines.split(',').map(c => c.trim()).filter(c => c) : [];
    const dishes = row.dish_liked ? row.dish_liked.split(',').map(d => d.trim()).filter(d => d) : [];
    
    let description = `Experience authentic ${cuisines.join(' and ')} cuisine`;
    
    if (dishes.length > 0) {
      description += ` with specialties including ${dishes.slice(0, 3).join(', ')}`;
    }
    
    if (row.location) {
      description += ` in the heart of ${row.location}`;
    }
    
    description += `. Known for ${row.rest_type || 'casual dining'} experience`;
    
    if (row.rate && row.rate !== '-' && row.rate !== 'NEW') {
      description += ` with a rating of ${row.rate}`;
    }
    
    return description;
  }

  /**
   * Generate SEO description
   * @param {Object} row - CSV row data
   * @param {Array} cuisines - Array of cuisines
   * @returns {string} SEO description
   */
  generateSEODescription(row, cuisines) {
    const location = row.location || row['listed_in(city)'] || '';
    const specialties = row.dish_liked ? row.dish_liked.split(',').map(d => d.trim()).filter(d => d).slice(0, 3) : [];
    
    let description = `Order ${cuisines.join(' and ')} food from ${row.name} in ${location}.`;
    
    if (specialties.length > 0) {
      description += ` Try their famous ${specialties.join(', ')}.`;
    }
    
    if (row.rate && row.rate !== '-' && row.rate !== 'NEW') {
      description += ` Rated ${row.rate} by customers.`;
    }
    
    return description;
  }

  /**
   * Generate SEO keywords
   * @param {string} name - Restaurant name
   * @param {Array} cuisines - Array of cuisines
   * @param {string} location - Location
   * @returns {Array} SEO keywords
   */
  generateSEOKeywords(name, cuisines, location) {
    const keywords = [
      name.toLowerCase(),
      ...cuisines.map(c => c.toLowerCase()),
      location ? location.toLowerCase() : '',
      'restaurant',
      'food',
      'dining',
      'delivery',
      'takeaway',
      'online ordering'
    ].filter(k => k);
    
    return [...new Set(keywords)]; // Remove duplicates
  }

  /**
   * Extract postal code from address
   * @param {string} address - Address string
   * @returns {string} Postal code
   */
  extractPostalCode(address) {
    // Simple regex to find Indian postal codes (6 digits)
    const postalCodeMatch = address.match(/\b\d{6}\b/);
    return postalCodeMatch ? postalCodeMatch[0] : '';
  }

  /**
   * Determine price range based on cost
   * @param {number} cost - Cost for two people
   * @returns {string} Price range
   */
  determinePriceRange(cost) {
    if (cost <= 300) return 'low';
    if (cost <= 700) return 'medium';
    if (cost <= 1200) return 'high';
    return 'premium';
  }

  /**
   * Get import statistics
   * @returns {Object} Import statistics
   */
  getImportStatistics() {
    return {
      processed: this.processedCount,
      errors: this.errorCount,
      success_rate: this.processedCount > 0 ? ((this.processedCount - this.errorCount) / this.processedCount * 100).toFixed(2) : 0
    };
  }
}

module.exports = DataImportService;
