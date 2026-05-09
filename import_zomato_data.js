#!/usr/bin/env node

const DataImportService = require('./phase2/src/services/dataImportService');
const path = require('path');
const logger = require('./phase2/src/utils/logger');

async function importZomatoData() {
  try {
    logger.info('Starting Zomato data import process...');
    
    const dataImportService = new DataImportService();
    const csvFilePath = path.join(__dirname, 'data', 'zomato_restaurants.csv');
    
    // Check if CSV file exists
    const fs = require('fs');
    if (!fs.existsSync(csvFilePath)) {
      throw new Error(`CSV file not found: ${csvFilePath}`);
    }
    
    // Import the data
    const results = await dataImportService.importZomatoData(csvFilePath);
    
    // Display results
    console.log('\n=== Zomato Data Import Results ===');
    console.log(`Total records processed: ${results.total}`);
    console.log(`Successfully imported: ${results.imported}`);
    console.log(`Skipped (duplicates): ${results.skipped}`);
    console.log(`Errors: ${results.errors.length}`);
    
    if (results.errors.length > 0) {
      console.log('\nFirst few errors:');
      results.errors.slice(0, 5).forEach((error, index) => {
        console.log(`${index + 1}. Row ${error.row}: ${error.error}`);
      });
    }
    
    // Get import statistics
    const stats = dataImportService.getImportStatistics();
    console.log('\n=== Import Statistics ===');
    console.log(`Processed: ${stats.processed}`);
    console.log(`Errors: ${stats.errors}`);
    console.log(`Success Rate: ${stats.success_rate}%`);
    
    logger.info('Zomato data import completed successfully', results);
    
  } catch (error) {
    console.error('Error during data import:', error);
    logger.error('Zomato data import failed:', error);
    process.exit(1);
  }
}

// Run the import
importZomatoData();
