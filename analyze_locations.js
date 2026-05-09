#!/usr/bin/env node

const fs = require('fs');
const csv = require('csv-parser');

async function analyzeLocations() {
  try {
    console.log('=== Analyzing Available Locations ===\n');
    
    const locations = {};
    
    fs.createReadStream('./data/zomato_restaurants.csv')
      .pipe(csv())
      .on('data', (row) => {
        const location = (row.location || row['listed_in(city)'] || 'Unknown').toLowerCase();
        locations[location] = (locations[location] || 0) + 1;
      })
      .on('end', () => {
        // Sort by count
        const sortedLocations = Object.entries(locations)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 20);
        
        console.log('Top 20 Locations by Restaurant Count:');
        sortedLocations.forEach(([location, count], index) => {
          console.log(`${index + 1}. ${location}: ${count} restaurants`);
        });
        
        // Check for Delhi variations
        const delhiVariations = ['delhi', 'new delhi', 'ncr', 'gurgaon', 'noida', 'faridabad', 'ghaziabad'];
        const foundDelhi = delhiVariations.some(variation => 
          sortedLocations.some(([loc]) => loc.toLowerCase().includes(variation))
        );
        
        console.log(`\n🔍 Delhi/NCR variations found: ${foundDelhi ? 'YES' : 'NO'}`);
        
        if (!foundDelhi) {
          console.log('\n📍 Available major locations:');
          sortedLocations.slice(0, 10).forEach(([loc, count]) => {
            console.log(`  ${loc} (${count} restaurants)`);
          });
        }
      })
      .on('error', (error) => {
        console.error('Error analyzing locations:', error);
      });
      
  } catch (error) {
    console.error('Error:', error);
  }
}

analyzeLocations();
