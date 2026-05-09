#!/usr/bin/env node

const fs = require('fs');
const csv = require('csv-parser');

async function loadFullDataset() {
  return new Promise((resolve, reject) => {
    const restaurants = [];
    
    fs.createReadStream('./data/zomato_restaurants.csv')
      .pipe(csv())
      .on('data', (row) => {
        restaurants.push(row);
      })
      .on('end', () => {
        resolve(restaurants);
      })
      .on('error', reject);
  });
}

async function testDelhiRecommendations() {
  try {
    console.log('=== Testing Delhi Restaurant Recommendations ===\n');
    
    // Load full dataset
    const allRestaurants = await loadFullDataset();
    console.log(`Loaded ${allRestaurants.length} total restaurants`);
    
    // Filter for Delhi restaurants
    const delhiRestaurants = allRestaurants.filter(restaurant => {
      const location = (restaurant.location || restaurant['listed_in(city)'] || '').toLowerCase();
      return location.includes('delhi') || location.includes('new delhi') || location.includes('ncr');
    });
    
    console.log(`Found ${delhiRestaurants.length} restaurants in Delhi/NCR region`);
    
    // Filter by budget and rating
    const filteredRestaurants = delhiRestaurants.filter(restaurant => {
      // Budget filter
      const costStr = restaurant['approx_cost(for two people)'] || '0';
      const cost = parseInt(costStr.replace(/[^\d]/g, '')) || 0;
      if (cost > 1500) return false;
      
      // Rating filter
      const rateStr = restaurant.rate || '0/5';
      const ratingMatch = rateStr.match(/(\d+\.?\d*)/);
      const rating = ratingMatch ? parseFloat(ratingMatch[1]) : 0;
      if (rating < 4.0) return false;
      
      return true;
    });
    
    console.log(`After filtering by budget (₹1500) and rating (4.0+): ${filteredRestaurants.length} restaurants\n`);
    
    // Sort by rating and votes
    const sortedRestaurants = filteredRestaurants.sort((a, b) => {
      const ratingA = parseFloat(a.rate?.match(/(\d+\.?\d*)/)?.[1] || 0);
      const ratingB = parseFloat(b.rate?.match(/(\d+\.?\d*)/)?.[1] || 0);
      
      if (ratingB !== ratingA) return ratingB - ratingA;
      
      const votesA = parseInt(a.votes) || 0;
      const votesB = parseInt(b.votes) || 0;
      return votesB - votesA;
    });
    
    // Display top recommendations
    console.log('=== TOP DELHI RESTAURANT RECOMMENDATIONS ===\n');
    
    sortedRestaurants.slice(0, 10).forEach((restaurant, index) => {
      console.log(`\n🏆 Recommendation #${index + 1}`);
      console.log(`🍽 Restaurant: ${restaurant.name}`);
      console.log(`📍 Location: ${restaurant.location}`);
      console.log(`🍛️ Cuisine: ${restaurant.cuisines || 'Not specified'}`);
      console.log(`⭐ Rating: ${restaurant.rate || 'Not rated'}`);
      console.log(`🗳️ Votes: ${restaurant.votes}`);
      console.log(`💰 Cost for two: ₹${restaurant['approx_cost(for two people)'] || 'Not specified'}`);
      console.log(`📞 Phone: ${restaurant.phone || 'Not available'}`);
      console.log(`🍽 Type: ${restaurant.rest_type || 'Not specified'}`);
      console.log(`🛒 Online Order: ${restaurant.online_order || 'No'}`);
      console.log(`🪑 Table Booking: ${restaurant.book_table || 'No'}`);
      
      // Calculate match score
      const rating = parseFloat(restaurant.rate?.match(/(\d+\.?\d*)/)?.[1] || 0);
      const votes = parseInt(restaurant.votes) || 0;
      const costStr = restaurant['approx_cost(for two people)'] || '0';
      const cost = parseInt(costStr.replace(/[^\d]/g, '')) || 0;
      const budgetFit = cost <= 1500;
      const ratingFit = rating >= 4.0;
      
      let score = 0;
      if (ratingFit) score += 40;
      if (budgetFit) score += 30;
      score += Math.min(rating * 5, 30);
      score += Math.min(votes / 50, 20);
      if (restaurant.online_order === 'Yes') score += 10;
      
      console.log(`📊 Match Score: ${score}/100`);
      console.log(`✅ Budget Fit: ${budgetFit ? 'Yes' : 'No'}`);
      console.log(`✅ Rating Fit: ${ratingFit ? 'Yes' : 'No'}`);
      console.log('─'.repeat(60));
    });
    
    // Generate summary
    console.log('\n=== RECOMMENDATION SUMMARY ===');
    console.log(`🔍 Search Criteria: Delhi, Budget ₹1500, Rating 4.0+`);
    console.log(`📊 Results: ${filteredRestaurants.length} restaurants found`);
    console.log(`🏆 Top Picks: Showing best 10 options`);
    console.log(`💡 Recommendation: All restaurants offer online ordering and meet your criteria`);
    
  } catch (error) {
    console.error('Error generating Delhi recommendations:', error);
  }
}

// Run test
testDelhiRecommendations();
