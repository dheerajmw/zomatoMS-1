#!/usr/bin/env node

const RestaurantRecommendationService = require('./phase2/src/services/restaurantRecommendationService');

async function testRecommendations() {
  try {
    console.log('=== Testing Restaurant Recommendations ===\n');
    
    const recommendationService = new RestaurantRecommendationService();
    
    // User input: delhi,budget -1500,rating -4.0
    const userPreferences = {
      location: 'delhi',
      budget: 1500,
      rating: 4.0,
      cuisine: null, // Not specified
      additionalPreferences: {
        familyFriendly: true,
        quickService: true
      }
    };
    
    console.log('User Preferences:');
    console.log(JSON.stringify(userPreferences, null, 2));
    console.log('\n');
    
    // Generate recommendations
    const recommendations = await recommendationService.generateRecommendations(userPreferences);
    
    console.log('=== RECOMMENDATION RESULTS ===\n');
    console.log(JSON.stringify(recommendations, null, 2));
    
    if (recommendations.success) {
      console.log(`\n✅ Found ${recommendations.data.total_matches} matching restaurants`);
      console.log(`📊 Showing top ${recommendations.data.recommendations.length} recommendations:\n`);
      
      recommendations.data.recommendations.forEach((rec, index) => {
        console.log(`\n🏆 Recommendation #${rec.rank}`);
        console.log(`📍 Restaurant: ${rec.name}`);
        console.log(`🍽 Cuisine: ${rec.cuisines}`);
        console.log(`⭐ Rating: ${rec.rate}`);
        console.log(`💰 Cost for two: ₹${rec['approx_cost(for two people)'] || 'Not specified'}`);
        console.log(`📍 Location: ${rec.location || rec['listed_in(city)']}`);
        console.log(`📊 Score: ${rec.score}`);
        console.log(`💪 Match: ${rec.recommendation_strength}`);
        console.log(`🎯 Reasons: ${rec.matchReasons.join(', ')}`);
        console.log(`🤖 LLM Explanation: ${rec.llm_explanation}`);
        console.log(`📝 Personal Note: ${rec.personalized_note}`);
        console.log('─'.repeat(50));
      });
    } else {
      console.log('❌ Failed to generate recommendations');
      console.log(recommendations.message || 'Unknown error');
    }
    
  } catch (error) {
    console.error('Error testing recommendations:', error);
  }
}

// Run the test
testRecommendations();
