/**
 * Parse and Validate Data Node
 * ID: parse-and-validate
 *
 * Parses AI response from OpenAI Vision API and validates expense data.
 * Extracts JSON from the response, validates required fields, and prepares
 * data for storage in Google Drive and Google Sheets.
 *
 * This file is structured for n8n Code nodes:
 * - Helper functions defined inline
 * - Main execution code at the bottom
 * - Returns array of items directly
 */

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extracts AI response text from various possible OpenAI/Langchain response structures.
 * @param {Object} item - The input item from n8n
 * @returns {string} The extracted AI response text
 * @throws {Error} If no valid text response is found
 */
function extractAIResponse(item) {
  // Handle case where item.json is an array (double-nested structure)
  let responseData = item.json;
  if (Array.isArray(item.json) && item.json.length > 0) {
    responseData = item.json[0];
  }

  let aiResponse = '';

  // Try multiple possible locations for the response text
  if (responseData.content && Array.isArray(responseData.content) && responseData.content.length > 0) {
    // Langchain node structure: content[0].text or content[0].output_text
    aiResponse = responseData.content[0].text || responseData.content[0].output_text || '';
  } else if (responseData.text) {
    // Direct text property
    aiResponse = responseData.text;
  } else if (responseData.message) {
    // Message property
    aiResponse = responseData.message;
  } else if (responseData.output) {
    // Output property
    aiResponse = responseData.output;
  } else if (typeof responseData === 'string') {
    // Entire json is the response
    aiResponse = responseData;
  }

  // Check if we got a valid response
  if (!aiResponse || typeof aiResponse !== 'string') {
    // Provide detailed debugging information
    const debugInfo = {
      hasContent: !!responseData.content,
      contentLength: responseData.content ? responseData.content.length : 0,
      contentFirstItem: responseData.content && responseData.content[0] ? Object.keys(responseData.content[0]) : null,
      hasText: !!responseData.text,
      hasMessage: !!responseData.message,
      jsonKeys: Object.keys(responseData || {}),
      isArray: Array.isArray(item.json),
      arrayLength: Array.isArray(item.json) ? item.json.length : 0
    };
    throw new Error(`No valid text response from OpenAI. Structure: ${JSON.stringify(debugInfo)}`);
  }

  // Check for OpenAI error or welcome messages
  if (aiResponse.includes('Welcome to the OpenAI API') || aiResponse.includes('Documentation is available')) {
    throw new Error('OpenAI API returned a welcome message instead of analyzing the image. Please verify your API configuration and ensure GPT-4 Vision is enabled on your OpenAI account.');
  }

  return aiResponse;
}

/**
 * Parses JSON from AI response, removing markdown code blocks if present.
 * @param {string} aiResponse - The raw AI response text
 * @returns {Object} The parsed expense data
 * @throws {Error} If JSON parsing fails
 */
function parseExpenseJSON(aiResponse) {
  try {
    // Remove markdown code blocks if present (```json ... ```)
    const cleanedResponse = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleanedResponse);
  } catch (error) {
    throw new Error(`Failed to parse AI response as JSON. Response was: ${aiResponse.substring(0, 200)}`);
  }
}

/**
 * Validates and applies default values to expense data.
 * @param {Object} expenseData - The parsed expense data
 * @throws {Error} If required fields are invalid or missing
 */
function validateAndApplyDefaults(expenseData) {
  // Validate required fields
  if (!expenseData.total_cost || isNaN(parseFloat(expenseData.total_cost))) {
    throw new Error('Invalid or missing total_cost in receipt. The image may be unclear or not contain a receipt.');
  }

  // Set defaults for optional fields
  expenseData.currency = expenseData.currency || 'CAD';
  expenseData.category = expenseData.category || 'Other';
  expenseData.payment_method = expenseData.payment_method || 'Unknown';
  expenseData.merchant_name = expenseData.merchant_name || 'Unknown Merchant';
  expenseData.date = expenseData.date || new Date().toISOString().split('T')[0];
}

/**
 * Formats card details for display (e.g., "Visa ****1234").
 * @param {Object} expenseData - The expense data containing card information
 * @returns {string} Formatted card details or empty string
 */
function formatCardDetails(expenseData) {
  if (!expenseData.card_last_4 && !expenseData.card_flag) {
    return '';
  }

  const flag = expenseData.card_flag || '';
  const last4 = expenseData.card_last_4 ? `****${expenseData.card_last_4}` : '';
  return `${flag} ${last4}`.trim();
}

/**
 * Generates month-based names for Google Drive folder and Sheet.
 * @param {string} date - The expense date (YYYY-MM-DD format)
 * @returns {Object} Object containing sheetName and folderName
 */
function generateMonthBasedNames(date) {
  const receiptDate = new Date(date);
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const monthName = monthNames[receiptDate.getMonth()];
  const year = receiptDate.getFullYear();

  return {
    sheetName: `${monthName} ${year}`,
    folderName: `Expenses_${monthName}_${year}`
  };
}

/**
 * Generates a unique filename for the receipt image.
 * @param {Object} expenseData - The expense data containing merchant name and date
 * @returns {string} The generated filename
 */
function generateReceiptFilename(expenseData) {
  const timestamp = Date.now();
  const merchantSlug = expenseData.merchant_name.replace(/[^a-zA-Z0-9]/g, '_');
  return `receipt_${expenseData.date}_${merchantSlug}_${timestamp}.jpg`;
}

/**
 * Retrieves binary data from the Download Receipt node.
 * @param {Object} nodeContext - n8n node context ($node)
 * @returns {Object} The binary data
 * @throws {Error} If binary data is not available
 */
function getBinaryDataFromDownloadNode(nodeContext) {
  const downloadReceiptNode = nodeContext['Download Receipt'];
  const binaryData = downloadReceiptNode?.binary?.data;

  if (!binaryData) {
    throw new Error('Receipt image data is missing. The image may not have been downloaded properly.');
  }

  return binaryData;
}

// ============================================================================
// MAIN EXECUTION CODE
// ============================================================================

// For testing: wrap in a function that can be exported
// For n8n: this function is called inline below
function executeParseAndValidate($input, $node) {
  const item = $input.first();

  // Step 1: Extract AI response from various possible structures
  const aiResponse = extractAIResponse(item);

  // Step 2: Parse JSON from the AI response
  const expenseData = parseExpenseJSON(aiResponse);

  // Step 3: Validate and apply defaults
  validateAndApplyDefaults(expenseData);

  // Step 4: Format card details
  const cardDetails = formatCardDetails(expenseData);

  // Step 5: Generate month-based folder and sheet names
  const { sheetName, folderName } = generateMonthBasedNames(expenseData.date);

  // Step 6: Generate unique filename
  const filename = generateReceiptFilename(expenseData);

  // Step 7: Get binary data from Download Receipt node
  // The Langchain OpenAI node only outputs the text response, not the binary data
  const binaryData = getBinaryDataFromDownloadNode($node);

  // Step 8: Get Telegram data for chat_id and message_id
  const telegramData = $node['Telegram Trigger'].json;
  const processingMessageId = $node['Send Processing Message'].json.message_id;

  // Step 9: Return formatted result
  return [{
    json: {
      ...expenseData,
      card_details: cardDetails,
      sheet_name: sheetName,
      folder_name: folderName,
      filename: filename,
      chat_id: telegramData.message.chat.id,
      processing_message_id: processingMessageId
    },
    binary: {
      data: binaryData
    }
  }];
}

// Export for testing
// Note: The sync script will unwrap executeParseAndValidate and remove this export
module.exports = executeParseAndValidate;
