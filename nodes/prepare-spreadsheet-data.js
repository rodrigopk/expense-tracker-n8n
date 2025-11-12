/**
 * Prepare Spreadsheet Data Node
 * ID: prepare-spreadsheet-data
 *
 * Prepares binary data for creating a new Google Sheets spreadsheet.
 * This node creates a minimal CSV file that will be uploaded to Google Drive
 * and converted to a Google Sheets file.
 */

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Creates a minimal CSV file with headers for a new Google Sheets spreadsheet.
 * @returns {Object} Buffer containing CSV data
 */
function createBlankSpreadsheetCSV() {
  // CSV with headers only - Google Sheets will be initialized with this structure
  const headers = 'Date,Merchant,Category,Payment Method,Card Details,Amount,Receipt Link,Running Total\n';
  return Buffer.from(headers, 'utf-8');
}

// ============================================================================
// MAIN EXECUTION CODE
// ============================================================================

function executePrepareSpreadsheetData($input, $node) {
  // Retrieve all necessary data from the Merge Folder ID node
  // This node runs when a new spreadsheet needs to be created
  const mergeData = $node['Merge Folder ID'].json;
  const binaryData = $node['Merge Folder ID'].binary.data;

  // Create a minimal CSV file for the spreadsheet upload
  const csvBuffer = createBlankSpreadsheetCSV();

  // Convert buffer to base64 for n8n binary data format
  const csvBinaryData = {
    data: csvBuffer.toString('base64'),
    mimeType: 'text/csv',
    fileName: 'expenses.csv',
    fileExtension: 'csv'
  };

  // Return data with the CSV file as binary
  // Google Drive will convert this CSV to a Google Sheets file
  return [{
    json: {
      ...mergeData
    },
    binary: {
      data: csvBinaryData,
      receipt: binaryData  // Preserve the receipt image for later upload
    }
  }];
}

// Export for testing
module.exports = executePrepareSpreadsheetData;
