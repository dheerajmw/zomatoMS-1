const { getDB } = require('../database/connection');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

class ReportsService {
  constructor() {
    this.db = getDB();
  }

  /**
   * Create a new report
   * @param {Object} reportData - Report data
   * @returns {Promise<Object>} Created report
   */
  async createReport(reportData) {
    try {
      const report = {
        report_id: uuidv4(),
        report_name: reportData.report_name,
        report_type: reportData.report_type,
        report_category: reportData.report_category,
        report_format: reportData.report_format || 'json',
        report_status: 'pending',
        report_parameters: reportData.report_parameters || {},
        filters: reportData.filters || {},
        dimensions: reportData.dimensions || [],
        metrics: reportData.metrics || [],
        groupings: reportData.groupings || [],
        sortings: reportData.sortings || [],
        start_date: reportData.start_date,
        end_date: reportData.end_date,
        timezone: reportData.timezone || 'UTC',
        created_by: reportData.created_by,
        created_by_type: reportData.created_by_type,
        requested_by: reportData.requested_by,
        requested_by_type: reportData.requested_by_type,
        is_public: reportData.is_public || false,
        allowed_users: reportData.allowed_users || [],
        allowed_roles: reportData.allowed_roles || [],
        access_permissions: reportData.access_permissions || {},
        send_notification: reportData.send_notification || false,
        notification_recipients: reportData.notification_recipients || [],
        notification_type: reportData.notification_type || 'email',
        notification_config: reportData.notification_config || {},
        is_scheduled: reportData.is_scheduled || false,
        schedule_type: reportData.schedule_type,
        schedule_config: reportData.schedule_config || {},
        is_active: reportData.is_active !== false,
        report_metadata: reportData.report_metadata || {},
        report_description: reportData.report_description,
        tags: reportData.tags || [],
        department: reportData.department,
        priority: reportData.priority || 'medium'
      };

      const [createdReport] = await this.db('reports').insert(report).returning('*');
      
      logger.info('Report created successfully', {
        report_id: createdReport.report_id,
        report_name: createdReport.report_name,
        report_type: createdReport.report_type
      });

      return createdReport;
    } catch (error) {
      logger.error('Error creating report:', error);
      throw error;
    }
  }

  /**
   * Generate report data
   * @param {string} reportId - Report ID
   * @returns {Promise<Object>} Generated report data
   */
  async generateReport(reportId) {
    try {
      // Get report details
      const report = await this.db('reports').where({ report_id: reportId }).first();
      if (!report) {
        throw new Error('Report not found');
      }

      // Update status to generating
      await this.db('reports')
        .where({ report_id: reportId })
        .update({
          report_status: 'generating',
          generation_started_at: new Date()
        });

      const startTime = Date.now();

      try {
        // Generate report data based on type
        let reportData;
        switch (report.report_type) {
          case 'analytics':
            reportData = await this.generateAnalyticsReport(report);
            break;
          case 'financial':
            reportData = await this.generateFinancialReport(report);
            break;
          case 'operational':
            reportData = await this.generateOperationalReport(report);
            break;
          case 'performance':
            reportData = await this.generatePerformanceReport(report);
            break;
          default:
            throw new Error(`Unsupported report type: ${report.report_type}`);
        }

        // Generate summary data
        const summaryData = this.generateSummaryData(reportData, report);

        // Generate chart data
        const chartData = this.generateChartData(reportData, report);

        // Generate table data
        const tableData = this.generateTableData(reportData, report);

        // Calculate generation duration
        const generationDuration = (Date.now() - startTime) / 1000;

        // Update report with generated data
        const updateData = {
          report_status: 'completed',
          generation_completed_at: new Date(),
          generation_duration_seconds: generationDuration,
          total_records_processed: Array.isArray(reportData) ? reportData.length : 1,
          report_data: reportData,
          summary_data: summaryData,
          chart_data: chartData,
          table_data: tableData,
          data_quality_score: this.calculateDataQualityScore(reportData),
          validation_status: 'validated',
          validated_at: new Date()
        };

        // Generate file if needed
        if (report.report_format !== 'json') {
          const fileResult = await this.generateReportFile(report, reportData, summaryData, chartData, tableData);
          updateData.file_path = fileResult.filePath;
          updateData.file_name = fileResult.fileName;
          updateData.file_type = fileResult.fileType;
          updateData.file_size_bytes = fileResult.fileSize;
          updateData.file_url = fileResult.fileUrl;
          updateData.file_generated_at = new Date();
          updateData.file_expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
        }

        const [updatedReport] = await this.db('reports')
          .where({ report_id: reportId })
          .update(updateData)
          .returning('*');

        // Send notification if configured
        if (report.send_notification && report.notification_recipients.length > 0) {
          await this.sendReportNotification(updatedReport);
        }

        logger.info('Report generated successfully', {
          report_id: reportId,
          report_name: report.report_name,
          generation_duration: generationDuration,
          records_processed: updateData.total_records_processed
        });

        return updatedReport;
      } catch (error) {
        // Update status to failed
        await this.db('reports')
          .where({ report_id: reportId })
          .update({
            report_status: 'failed',
            generation_completed_at: new Date(),
            generation_error: error.message
          });

        throw error;
      }
    } catch (error) {
      logger.error('Error generating report:', error);
      throw error;
    }
  }

  /**
   * Generate analytics report
   * @param {Object} report - Report configuration
   * @returns {Promise<Object>} Analytics report data
   */
  async generateAnalyticsReport(report) {
    try {
      const { start_date, end_date, filters, dimensions, metrics } = report;

      // Query analytics events
      let query = this.db('analytics_events')
        .where('event_timestamp', '>=', start_date)
        .where('event_timestamp', '<=', end_date);

      // Apply filters
      if (filters.event_name) {
        query = query.where('event_name', filters.event_name);
      }

      if (filters.event_category) {
        query = query.where('event_category', filters.event_category);
      }

      if (filters.user_type) {
        query = query.where('user_type', filters.user_type);
      }

      // Apply dimensions for grouping
      if (dimensions.length > 0) {
        const selectFields = [...dimensions, ...metrics.map(m => `COUNT(*) as ${m}`)];
        query = query.select(...selectFields);
        query = query.groupBy(dimensions);
      } else {
        query = query.select(...metrics.map(m => `COUNT(*) as ${m}`));
      }

      // Apply sorting
      if (report.sortings && report.sortings.length > 0) {
        report.sortings.forEach(sort => {
          query = query.orderBy(sort.field, sort.direction);
        });
      } else {
        query = query.orderBy('event_timestamp', 'desc');
      }

      const data = await query;

      return data;
    } catch (error) {
      logger.error('Error generating analytics report:', error);
      throw error;
    }
  }

  /**
   * Generate financial report
   * @param {Object} report - Report configuration
   * @returns {Promise<Object>} Financial report data
   */
  async generateFinancialReport(report) {
    try {
      const { start_date, end_date, filters } = report;

      // This would typically query orders, payments, etc.
      // For now, return placeholder data
      const data = {
        total_revenue: 0,
        total_orders: 0,
        average_order_value: 0,
        payment_methods_breakdown: {},
        revenue_by_day: [],
        revenue_by_category: [],
        revenue_by_restaurant: [],
        refunds_and_cancellations: 0,
        net_revenue: 0
      };

      return data;
    } catch (error) {
      logger.error('Error generating financial report:', error);
      throw error;
    }
  }

  /**
   * Generate operational report
   * @param {Object} report - Report configuration
   * @returns {Promise<Object>} Operational report data
   */
  async generateOperationalReport(report) {
    try {
      const { start_date, end_date, filters } = report;

      // This would typically query orders, deliveries, partners, etc.
      // For now, return placeholder data
      const data = {
        total_orders: 0,
        completed_orders: 0,
        cancelled_orders: 0,
        order_completion_rate: 0,
        average_delivery_time: 0,
        partner_utilization: 0,
        restaurant_performance: [],
        delivery_performance: [],
        operational_efficiency: 0
      };

      return data;
    } catch (error) {
      logger.error('Error generating operational report:', error);
      throw error;
    }
  }

  /**
   * Generate performance report
   * @param {Object} report - Report configuration
   * @returns {Promise<Object>} Performance report data
   */
  async generatePerformanceReport(report) {
    try {
      const { start_date, end_date, filters } = report;

      // This would typically query various performance metrics
      // For now, return placeholder data
      const data = {
        system_performance: {
          response_time: 0,
          throughput: 0,
          error_rate: 0,
          uptime: 0
        },
        user_performance: {
          user_satisfaction: 0,
          user_retention: 0,
          user_engagement: 0
        },
        business_performance: {
          revenue_growth: 0,
          customer_acquisition: 0,
          market_share: 0
        }
      };

      return data;
    } catch (error) {
      logger.error('Error generating performance report:', error);
      throw error;
    }
  }

  /**
   * Generate summary data
   * @param {Object} reportData - Report data
   * @param {Object} report - Report configuration
   * @returns {Object} Summary data
   */
  generateSummaryData(reportData, report) {
    try {
      const summary = {
        total_records: Array.isArray(reportData) ? reportData.length : 1,
        date_range: {
          start: report.start_date,
          end: report.end_date
        },
        report_type: report.report_type,
        generated_at: new Date().toISOString()
      };

      // Add summary based on report type
      if (report.report_type === 'analytics') {
        summary.total_events = Array.isArray(reportData) ? reportData.length : 0;
        summary.unique_users = new Set(reportData.map(d => d.user_id)).size;
      }

      return summary;
    } catch (error) {
      logger.error('Error generating summary data:', error);
      return {};
    }
  }

  /**
   * Generate chart data
   * @param {Object} reportData - Report data
   * @param {Object} report - Report configuration
   * @returns {Object} Chart data
   */
  generateChartData(reportData, report) {
    try {
      const charts = [];

      // Generate charts based on report type and dimensions
      if (report.report_type === 'analytics' && Array.isArray(reportData)) {
        // Event count over time
        const eventsOverTime = this.aggregateByTime(reportData, 'event_timestamp', 'count');
        charts.push({
          type: 'line',
          title: 'Events Over Time',
          data: eventsOverTime
        });

        // Events by category
        const eventsByCategory = this.aggregateByField(reportData, 'event_category', 'count');
        charts.push({
          type: 'pie',
          title: 'Events by Category',
          data: eventsByCategory
        });
      }

      return charts;
    } catch (error) {
      logger.error('Error generating chart data:', error);
      return [];
    }
  }

  /**
   * Generate table data
   * @param {Object} reportData - Report data
   * @param {Object} report - Report configuration
   * @returns {Array} Table data
   */
  generateTableData(reportData, report) {
    try {
      if (Array.isArray(reportData)) {
        return reportData.slice(0, 1000); // Limit to 1000 rows for table view
      }
      return [];
    } catch (error) {
      logger.error('Error generating table data:', error);
      return [];
    }
  }

  /**
   * Generate report file
   * @param {Object} report - Report configuration
   * @param {Object} reportData - Report data
   * @param {Object} summaryData - Summary data
   * @param {Object} chartData - Chart data
   * @param {Object} tableData - Table data
   * @returns {Promise<Object>} File generation result
   */
  async generateReportFile(report, reportData, summaryData, chartData, tableData) {
    try {
      const fileName = `${report.report_name}_${moment().format('YYYY-MM-DD_HH-mm-ss')}`;
      let filePath, fileType, fileSize;

      switch (report.report_format) {
        case 'csv':
          ({ filePath, fileSize } = await this.generateCSVFile(fileName, tableData));
          fileType = 'csv';
          break;
        case 'excel':
          ({ filePath, fileSize } = await this.generateExcelFile(fileName, reportData, summaryData, chartData, tableData));
          fileType = 'xlsx';
          break;
        case 'pdf':
          ({ filePath, fileSize } = await this.generatePDFFile(fileName, report, summaryData, chartData, tableData));
          fileType = 'pdf';
          break;
        default:
          throw new Error(`Unsupported report format: ${report.report_format}`);
      }

      // Generate file URL (in production, this would be a CDN URL)
      const fileUrl = `/reports/${fileName}.${fileType}`;

      return {
        filePath,
        fileName: `${fileName}.${fileType}`,
        fileType,
        fileSize,
        fileUrl
      };
    } catch (error) {
      logger.error('Error generating report file:', error);
      throw error;
    }
  }

  /**
   * Generate CSV file
   * @param {string} fileName - File name
   * @param {Array} data - Table data
   * @returns {Promise<Object>} File generation result
   */
  async generateCSVFile(fileName, data) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      
      const filePath = path.join(process.cwd(), 'uploads', 'reports', `${fileName}.csv`);
      
      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true });

      // Generate CSV content
      let csvContent = '';
      
      if (data.length > 0) {
        // Headers
        const headers = Object.keys(data[0]);
        csvContent += headers.join(',') + '\n';
        
        // Data rows
        data.forEach(row => {
          const values = headers.map(header => {
            const value = row[header];
            return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
          });
          csvContent += values.join(',') + '\n';
        });
      }

      await fs.writeFile(filePath, csvContent);
      
      const stats = await fs.stat(filePath);
      
      return { filePath, fileSize: stats.size };
    } catch (error) {
      logger.error('Error generating CSV file:', error);
      throw error;
    }
  }

  /**
   * Generate Excel file
   * @param {string} fileName - File name
   * @param {Object} reportData - Report data
   * @param {Object} summaryData - Summary data
   * @param {Object} chartData - Chart data
   * @param {Array} tableData - Table data
   * @returns {Promise<Object>} File generation result
   */
  async generateExcelFile(fileName, reportData, summaryData, chartData, tableData) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      
      const filePath = path.join(process.cwd(), 'uploads', 'reports', `${fileName}.xlsx`);
      
      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true });

      const workbook = new ExcelJS.Workbook();
      
      // Summary sheet
      const summarySheet = workbook.addWorksheet('Summary');
      this.addSummaryToSheet(summarySheet, summaryData);
      
      // Data sheet
      if (Array.isArray(tableData) && tableData.length > 0) {
        const dataSheet = workbook.addWorksheet('Data');
        this.addTableToSheet(dataSheet, tableData);
      }
      
      // Charts sheet
      if (chartData.length > 0) {
        const chartsSheet = workbook.addWorksheet('Charts');
        this.addChartsToSheet(chartsSheet, chartData);
      }

      await workbook.xlsx.writeFile(filePath);
      
      const stats = await fs.stat(filePath);
      
      return { filePath, fileSize: stats.size };
    } catch (error) {
      logger.error('Error generating Excel file:', error);
      throw error;
    }
  }

  /**
   * Generate PDF file
   * @param {string} fileName - File name
   * @param {Object} report - Report configuration
   * @param {Object} summaryData - Summary data
   * @param {Object} chartData - Chart data
   * @param {Array} tableData - Table data
   * @returns {Promise<Object>} File generation result
   */
  async generatePDFFile(fileName, report, summaryData, chartData, tableData) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      
      const filePath = path.join(process.cwd(), 'uploads', 'reports', `${fileName}.pdf`);
      
      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true });

      const doc = new PDFDocument();
      const stream = fs.createWriteStream(filePath);
      
      doc.pipe(stream);
      
      // Add content to PDF
      this.addContentToPDF(doc, report, summaryData, chartData, tableData);
      
      doc.end();
      
      return new Promise((resolve, reject) => {
        stream.on('finish', async () => {
          const stats = await fs.stat(filePath);
          resolve({ filePath, fileSize: stats.size });
        });
        stream.on('error', reject);
      });
    } catch (error) {
      logger.error('Error generating PDF file:', error);
      throw error;
    }
  }

  /**
   * Calculate data quality score
   * @param {Object} data - Report data
   * @returns {number} Quality score (0-1)
   */
  calculateDataQualityScore(data) {
    try {
      let score = 1.0;
      
      if (Array.isArray(data)) {
        if (data.length === 0) {
          score = 0.5; // No data
        } else {
          // Check for missing values
          const totalFields = Object.keys(data[0]).length;
          let missingValues = 0;
          
          data.forEach(row => {
            Object.values(row).forEach(value => {
              if (value === null || value === undefined || value === '') {
                missingValues++;
              }
            });
          });
          
          const missingRatio = missingValues / (data.length * totalFields);
          score = Math.max(0, 1 - missingRatio);
        }
      }
      
      return Math.round(score * 100) / 100;
    } catch (error) {
      logger.error('Error calculating data quality score:', error);
      return 0.5;
    }
  }

  /**
   * Send report notification
   * @param {Object} report - Report data
   * @returns {Promise<void>}
   */
  async sendReportNotification(report) {
    try {
      // This would integrate with the notification service
      logger.info('Report notification sent', {
        report_id: report.report_id,
        recipients: report.notification_recipients.length
      });
    } catch (error) {
      logger.error('Error sending report notification:', error);
    }
  }

  /**
   * Aggregate data by time
   * @param {Array} data - Data array
   * @param {string} timeField - Time field name
   * @param {string} aggregation - Aggregation type
   * @returns {Array} Aggregated data
   */
  aggregateByTime(data, timeField, aggregation) {
    try {
      const aggregated = {};
      
      data.forEach(item => {
        const time = moment(item[timeField]).format('YYYY-MM-DD');
        
        if (!aggregated[time]) {
          aggregated[time] = { time, value: 0 };
        }
        
        if (aggregation === 'count') {
          aggregated[time].value++;
        } else if (aggregation === 'sum') {
          aggregated[time].value += item.value || 0;
        }
      });
      
      return Object.values(aggregated).sort((a, b) => a.time.localeCompare(b.time));
    } catch (error) {
      logger.error('Error aggregating by time:', error);
      return [];
    }
  }

  /**
   * Aggregate data by field
   * @param {Array} data - Data array
   * @param {string} field - Field name
   * @param {string} aggregation - Aggregation type
   * @returns {Array} Aggregated data
   */
  aggregateByField(data, field, aggregation) {
    try {
      const aggregated = {};
      
      data.forEach(item => {
        const key = item[field];
        
        if (!aggregated[key]) {
          aggregated[key] = { key, value: 0 };
        }
        
        if (aggregation === 'count') {
          aggregated[key].value++;
        } else if (aggregation === 'sum') {
          aggregated[key].value += item.value || 0;
        }
      });
      
      return Object.values(aggregated).sort((a, b) => b.value - a.value);
    } catch (error) {
      logger.error('Error aggregating by field:', error);
      return [];
    }
  }

  /**
   * Add summary to Excel sheet
   * @param {Object} worksheet - Excel worksheet
   * @param {Object} summaryData - Summary data
   */
  addSummaryToSheet(worksheet, summaryData) {
    try {
      let row = 1;
      
      worksheet.getCell(`A${row}`).value = 'Report Summary';
      worksheet.getCell(`A${row}`).font = { bold: true, size: 16 };
      row++;
      
      Object.entries(summaryData).forEach(([key, value]) => {
        worksheet.getCell(`A${row}`).value = key;
        worksheet.getCell(`B${row}`).value = value;
        row++;
      });
    } catch (error) {
      logger.error('Error adding summary to sheet:', error);
    }
  }

  /**
   * Add table to Excel sheet
   * @param {Object} worksheet - Excel worksheet
   * @param {Array} tableData - Table data
   */
  addTableToSheet(worksheet, tableData) {
    try {
      if (tableData.length === 0) return;
      
      // Headers
      const headers = Object.keys(tableData[0]);
      headers.forEach((header, index) => {
        worksheet.getCell(`${String.fromCharCode(65 + index)}1`).value = header;
        worksheet.getCell(`${String.fromCharCode(65 + index)}1`).font = { bold: true };
      });
      
      // Data rows
      tableData.forEach((row, rowIndex) => {
        const rowNumber = rowIndex + 2;
        headers.forEach((header, colIndex) => {
          worksheet.getCell(`${String.fromCharCode(65 + colIndex)}${rowNumber}`).value = row[header];
        });
      });
    } catch (error) {
      logger.error('Error adding table to sheet:', error);
    }
  }

  /**
   * Add charts to Excel sheet
   * @param {Object} worksheet - Excel worksheet
   * @param {Array} chartData - Chart data
   */
  addChartsToSheet(worksheet, chartData) {
    try {
      let row = 1;
      
      chartData.forEach((chart, index) => {
        worksheet.getCell(`A${row}`).value = `Chart ${index + 1}: ${chart.title}`;
        worksheet.getCell(`A${row}`).font = { bold: true };
        row++;
        
        worksheet.getCell(`A${row}`).value = 'Type:';
        worksheet.getCell(`B${row}`).value = chart.type;
        row++;
        
        worksheet.getCell(`A${row}`).value = 'Data:';
        worksheet.getCell(`B${row}`).value = JSON.stringify(chart.data);
        row++;
        
        row++; // Empty row between charts
      });
    } catch (error) {
      logger.error('Error adding charts to sheet:', error);
    }
  }

  /**
   * Add content to PDF
   * @param {Object} doc - PDF document
   * @param {Object} report - Report configuration
   * @param {Object} summaryData - Summary data
   * @param {Object} chartData - Chart data
   * @param {Array} tableData - Table data
   */
  addContentToPDF(doc, report, summaryData, chartData, tableData) {
    try {
      // Title
      doc.fontSize(20).text(report.report_name, { align: 'center' });
      doc.moveDown();
      
      // Summary
      doc.fontSize(14).text('Summary', { underline: true });
      doc.fontSize(12);
      Object.entries(summaryData).forEach(([key, value]) => {
        doc.text(`${key}: ${value}`);
      });
      doc.moveDown();
      
      // Table data
      if (Array.isArray(tableData) && tableData.length > 0) {
        doc.fontSize(14).text('Data', { underline: true });
        doc.fontSize(10);
        
        tableData.slice(0, 50).forEach((row, index) => {
          if (index === 0) {
            // Headers
            Object.keys(row).forEach(key => {
              doc.text(`${key}: ${row[key]}`);
            });
          } else {
            // Data row
            Object.entries(row).forEach(([key, value]) => {
              doc.text(`${value}`);
            });
          }
        });
      }
    } catch (error) {
      logger.error('Error adding content to PDF:', error);
    }
  }

  /**
   * Get reports
   * @param {Object} filters - Query filters
   * @returns {Promise<Object>} Reports data
   */
  async getReports(filters = {}) {
    try {
      const {
        report_type,
        report_category,
        report_status,
        created_by,
        page = 1,
        limit = 20,
        sort_by = 'created_at',
        sort_order = 'desc'
      } = filters;

      let query = this.db('reports');

      // Apply filters
      if (report_type) {
        query = query.where('report_type', report_type);
      }

      if (report_category) {
        query = query.where('report_category', report_category);
      }

      if (report_status) {
        query = query.where('report_status', report_status);
      }

      if (created_by) {
        query = query.where('created_by', created_by);
      }

      // Get total count
      const totalQuery = query.clone().clearSelect().clearOrder().count('* as total');
      const [{ total }] = await totalQuery;

      // Apply sorting and pagination
      const validSortFields = ['created_at', 'updated_at', 'generation_completed_at', 'report_name', 'report_type'];
      const sortField = validSortFields.includes(sort_by) ? sortBy : 'created_at';
      const sortDirection = sort_order === 'asc' ? 'asc' : 'desc';

      const reports = await query
        .select('*')
        .orderBy(sortField, sortDirection)
        .limit(limit)
        .offset((page - 1) * limit);

      return {
        reports,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(total),
          totalPages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logger.error('Error getting reports:', error);
      throw error;
    }
  }

  /**
   * Get report by ID
   * @param {string} reportId - Report ID
   * @returns {Promise<Object>} Report data
   */
  async getReportById(reportId) {
    try {
      const report = await this.db('reports').where({ report_id: reportId }).first();
      
      if (!report) {
        throw new Error('Report not found');
      }

      return report;
    } catch (error) {
      logger.error('Error getting report by ID:', error);
      throw error;
    }
  }

  /**
   * Delete report
   * @param {string} reportId - Report ID
   * @returns {Promise<Object>} Deleted report
   */
  async deleteReport(reportId) {
    try {
      const [report] = await this.db('reports')
        .where({ report_id: reportId })
        .del()
        .returning('*');

      if (!report) {
        throw new Error('Report not found');
      }

      // Delete file if exists
      if (report.file_path) {
        const fs = require('fs').promises;
        try {
          await fs.unlink(report.file_path);
        } catch (error) {
          logger.warn('Failed to delete report file:', error);
        }
      }

      logger.info('Report deleted successfully', {
        report_id: reportId,
        file_path: report.file_path
      });

      return {
        success: true,
        message: 'Report deleted successfully',
        data: report
      };
    } catch (error) {
      logger.error('Error deleting report:', error);
      throw error;
    }
  }
}

module.exports = ReportsService;
