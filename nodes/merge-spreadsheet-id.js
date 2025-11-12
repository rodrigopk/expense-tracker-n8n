/**
 * Merge Spreadsheet ID Node
 * ID: merge-spreadsheet-id
 *
 * Merges spreadsheet ID from either the spreadsheet check or spreadsheet creation operation.
 * This node handles two paths:
 * - Path 1: Spreadsheet already exists (from check)
 * - Path 2: Spreadsheet was just created (from create operation)
 *
 * IMPORTANT: This node must also properly retrieve the receipt binary data,
 * which may be in different locations depending on the path taken:
 * - Path 1: binary.data from Merge Folder ID (passed through)
 * - Path 2: binary.receipt from Prepare Spreadsheet Data (CSV creation replaced binary.data)
 */

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Retrieves the receipt binary data from various possible sources.
 * When a spreadsheet is created, the Prepare Spreadsheet Data node stores
 * the receipt in binary.receipt instead of binary.data (which contains the CSV).
 * @param {Object} $input - The current input item
 * @param {Object} $node - The n8n node context
 * @returns {Object} The receipt binary data
 * @throws {Error} If receipt binary data cannot be found
 */
function getReceiptBinaryData($input, $node) {
  const currentItem = $input.first();

  /**
   * Helper function to check if value is valid binary data.
   * In n8n, binary data is an object with properties like:
   * { data: "base64-string", mimeType: "image/jpeg", fileName: "file.jpg" }
   * We need to ensure both the object exists AND has a valid 'data' property.
   * @param {*} data - The binary data to validate
   * @returns {boolean} True if data is valid binary data
   */
  const isValidBinaryData = (data) => {
    // Check if data exists and is not empty
    if (data === null || data === undefined || data === '') {
      return false;
    }

    // If data is an object (which binary data should be), verify it has a valid 'data' property
    if (typeof data === 'object') {
      // Check if the 'data' property exists and is not empty
      return data.data !== null && data.data !== undefined && data.data !== '';
    }

    // For backward compatibility, if it's a string, it might be the base64 data directly
    return typeof data === 'string' && data.length > 0;
  };

  // Priority 1: Check if current item has binary.receipt (from Prepare Spreadsheet Data)
  if (currentItem.binary && isValidBinaryData(currentItem.binary.receipt)) {
    return currentItem.binary.receipt;
  }

  // Priority 2: Check if current item has binary.data (from Spreadsheet Needs Creation? false path)
  if (currentItem.binary && isValidBinaryData(currentItem.binary.data)) {
    return currentItem.binary.data;
  }

  // Priority 3: Try to get from Prepare Spreadsheet Data node (if it executed)
  try {
    const prepareSpreadsheetData = $node['Prepare Spreadsheet Data'];
    if (prepareSpreadsheetData && prepareSpreadsheetData.binary && isValidBinaryData(prepareSpreadsheetData.binary.receipt)) {
      return prepareSpreadsheetData.binary.receipt;
    }
  } catch (e) {
    // Node didn't execute, continue to next fallback
  }

  // Priority 4: Fallback to Merge Folder ID node (original source)
  try {
    const mergeFolderData = $node['Merge Folder ID'];
    if (mergeFolderData && mergeFolderData.binary && isValidBinaryData(mergeFolderData.binary.data)) {
      return mergeFolderData.binary.data;
    }
  } catch (e) {
    // Node data not available
  }

  // If we get here, we couldn't find the receipt data
  throw new Error('Receipt binary data is missing. Unable to upload receipt to Google Drive.');
}

// ============================================================================
// MAIN EXECUTION CODE
// ============================================================================

function executeMergeSpreadsheetId($input, $node) {
  // Merge spreadsheet ID from either check or create operation
  const mergeData = $node['Merge Folder ID'].json;
  const spreadsheetCheck = $node['Check Spreadsheet Exists'].json;

  let spreadsheetId;
  let spreadsheetName;

  if (spreadsheetCheck && spreadsheetCheck.files && spreadsheetCheck.files.length > 0) {
    // Spreadsheet already exists
    spreadsheetId = spreadsheetCheck.files[0].id;
    spreadsheetName = spreadsheetCheck.files[0].name;
  } else {
    // Spreadsheet was just created
    const createResult = $node['Create Spreadsheet File'].json;
    spreadsheetId = createResult.id;
    spreadsheetName = createResult.name;
  }

  // Get receipt binary data from the correct source
  const receiptBinaryData = getReceiptBinaryData($input, $node);

  return [{
    json: {
      ...mergeData,
      spreadsheet_id: spreadsheetId,
      spreadsheet_name: spreadsheetName
    },
    binary: {
      data: receiptBinaryData
    }
  }];
}

// Export for testing
module.exports = executeMergeSpreadsheetId;
