# Troubleshooting Guide - Expense Tracker

Comprehensive solutions to common issues you may encounter with the expense tracking workflows.

## Table of Contents

1. [Using Debug Logging](#using-debug-logging)
2. [Telegram Issues](#telegram-issues)
3. [OpenAI / Receipt Analysis Issues](#openai--receipt-analysis-issues)
4. [Google Sheets Issues](#google-sheets-issues)
5. [Google Drive Issues](#google-drive-issues)
6. [Gmail / Email Issues](#gmail--email-issues)
7. [Workflow Execution Issues](#workflow-execution-issues)
8. [Data Quality Issues](#data-quality-issues)
9. [Performance Issues](#performance-issues)

---

## Using Debug Logging

When troubleshooting complex issues, enable debug logging to see detailed execution information:

### Quick Start

```bash
# 1. Clone/navigate to the repository
cd expense-tracker-n8n

# 2. Enable debug logs
npm run sync:debug

# 3. Import updated workflow to n8n
# (Go to workflow → Import from File → receipt-processing.json)

# 4. Run the workflow and check execution logs in n8n
```

### What You'll See

Debug logs appear in n8n execution output with timestamps and context:

```
[DEBUG] 2025-11-10T10:30:45.123Z Parse And Validate: Execution started
[DEBUG] 2025-11-10T10:30:45.234Z Parse And Validate: AI response extracted {type: "string", length: 234...}
[DEBUG] 2025-11-10T10:30:45.345Z Parse And Validate: Expense data parsed {total_cost: 45.28...}
```

### When to Use

- Investigating errors with unclear root cause
- Understanding data flow issues
- Debugging OpenAI response structure changes
- Capturing state before errors occur
- Troubleshooting intermittent failures

### After Debugging

Remove debug logs from production:

```bash
npm run sync
# Then re-import the workflow to n8n
```

### Full Documentation

See [Debug Logging Guide](debug-logging-guide.md) for complete details on:
- What gets logged
- How to read debug output
- Common debugging scenarios
- Performance considerations
- Best practices

---

## Telegram Issues

### Bot Not Responding to Messages

**Symptoms**:
- Send photo to bot, no response
- No "Processing..." message appears
- Workflow not triggering

**Possible Causes & Solutions**:

1. **Workflow Not Activated**
   ```
   Solution:
   - Open Receipt Processing workflow in n8n
   - Check activation toggle (top right)
   - Ensure it's ON (green)
   ```

2. **Wrong Bot Token**
   ```
   Solution:
   - Go to Credentials in n8n
   - Edit Telegram credential
   - Verify token matches BotFather
   - Test with: https://api.telegram.org/bot<TOKEN>/getMe
   ```

3. **n8n Not Accessible to Telegram**
   ```
   For Self-Hosted:
   - Ensure n8n is publicly accessible
   - Check firewall rules
   - Verify webhook URL is set correctly
   - Test with: curl https://your-domain.com/webhook/...
   ```

4. **Telegram Trigger Configuration**
   ```
   Solution:
   - Open workflow
   - Click Telegram Trigger node
   - Ensure "Updates" includes "message"
   - Re-save the workflow
   ```

**Diagnostic Steps**:
```bash
# 1. Check bot status
curl https://api.telegram.org/bot<YOUR_TOKEN>/getMe

# 2. Check recent updates
curl https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates

# 3. Check webhook info
curl https://api.telegram.org/bot<YOUR_TOKEN>/getWebhookInfo
```

### "Please send a photo of your receipt" Error

**Symptoms**:
- Bot responds but asks for photo even when photo sent

**Causes & Solutions**:

1. **Sent as File Instead of Photo**
   ```
   Solution:
   - Use "Send Photo" option in Telegram
   - Don't use "Send as File" or "Document"
   - Compress option can be ON or OFF
   ```

2. **Photo Check Logic Issue**
   ```
   Solution:
   - Open workflow
   - Check "Check Photo Exists" IF node
   - Verify condition: $json.message.photo !== undefined
   ```

### "Could not download the receipt image" Error

**Symptoms**:
- Bot shows error: "Could not download the receipt image"
- Error occurs after "Processing..." message
- Message mentions: "The resource you are requesting could not be found"

**Causes & Solutions**:

1. **Photo Expired or Deleted**
   ```
   Solution:
   - Telegram file links expire after ~1 hour
   - Ensure workflow processes immediately
   - Don't test with old messages
   - Send a fresh photo to test
   ```

2. **Incorrect Download Node Configuration**
   ```
   Solution:
   - Open workflow in n8n
   - Click "Download Receipt" node
   - Verify parameters:
     * Resource: file
     * Operation: get
     * File ID: Expression referencing photo array
   ```

3. **Bot Permissions Issue**
   ```
   Solution:
   - Regenerate bot token in BotFather
   - Update token in n8n credentials
   - Reactivate the workflow
   ```

4. **Photo Sent as Document**
   ```
   Solution:
   - Send photo using "Send Photo" option
   - NOT "Send File" or "Attach Document"
   - Photo should appear inline in chat
   ```

**Diagnostic Steps**:
1. Check n8n execution log for exact error message
2. Verify bot token is valid: `curl https://api.telegram.org/bot<TOKEN>/getMe`
3. Test with a newly taken photo (not forwarded/old)
4. Ensure photo is sent as image, not document

### Bot Responds Slowly

**Solutions**:
- OpenAI API may be slow (normal: 5-10 seconds)
- Check n8n execution history for bottlenecks
- Verify internet connection speed
- Consider upgrading OpenAI tier for faster responses

---

## OpenAI / Receipt Analysis Issues

### "Welcome to the OpenAI API" or Configuration Error

**Symptoms**:
- Bot shows error: "OpenAI API configuration issue"
- Error mentions: "Welcome to the OpenAI API! Documentation is available..."
- Workflow fails at "Analyze Receipt with AI" node
- Error about verifying API configuration or GPT-4 Vision access

**Causes & Solutions**:

1. **Incorrect OpenAI Node Configuration**
   ```
   Solution:
   - Open workflow in n8n
   - Click "Analyze Receipt with AI" node
   - Verify configuration:
     * Resource: image
     * Operation: analyze (langchain node) or analyzeImage (legacy node)
     * Model: gpt-4-vision-preview (or gpt-4o)
     * Input Type: binary
     * Input Data Field Name: data
   - Note: The workflow supports both node types
   - Save and reactivate workflow
   ```

2. **Invalid or Missing API Key**
   ```
   Solution:
   - Go to n8n Credentials
   - Edit OpenAI API credential
   - Verify API key starts with "sk-"
   - Test key at: https://platform.openai.com/api-keys
   - Generate new key if needed
   ```

3. **GPT-4 Vision Not Enabled**
   ```
   Solution:
   - Visit https://platform.openai.com/account/limits
   - Check if GPT-4 Vision is available
   - May need to add credits or upgrade tier
   - Minimum $5 credit usually required
   ```

4. **Insufficient OpenAI Credits**
   ```
   Solution:
   - Check balance at: https://platform.openai.com/account/billing
   - Add payment method if not present
   - Add credits (minimum $5 recommended)
   - Each receipt analysis costs ~$0.01-0.02
   ```

**Diagnostic Steps**:
1. Check n8n execution log to see the exact API response
2. Verify API key in OpenAI dashboard
3. Test API key with curl:
   ```bash
   curl https://api.openai.com/v1/models \
     -H "Authorization: Bearer YOUR_API_KEY"
   ```
4. Confirm GPT-4 Vision access and credits

### "No response received from OpenAI API" (but API call succeeded)

**Symptoms**:
- Error: "No response received from OpenAI API. Please check your API key and credits."
- OpenAI node shows successful execution with valid response
- Workflow fails at "Parse and Validate Data" node
- n8n execution log shows OpenAI returned valid data

**Cause**:
- The OpenAI node response structure changed between node versions
- Legacy node: response at `json.text` or `json.message`
- Langchain node: response at `json.content[0].text`

**Solution**:
```
This should be automatically handled by the workflow code.

If you still see this error:
1. Check n8n execution log for the exact response structure
2. Verify the "Parse and Validate Data" node has updated code
3. The code should check for both:
   - item.json.content[0].text (langchain node)
   - item.json.text or item.json.message (legacy node)
4. Update to latest workflow version from repository
```

### "No valid text response from OpenAI" with jsonKeys: ["0"]

**Symptoms**:
- Error: "No valid text response from OpenAI. Structure: {"hasContent":false,...,"jsonKeys":["0"]}"
- Workflow fails at "Parse and Validate Data" node
- OpenAI node shows successful response with valid JSON
- Error shows "jsonKeys":["0"] indicating an array structure

**Cause**:
- OpenAI Langchain node returns a double-nested array structure: `[[{...}]]`
- The Parse and Validate Data node was expecting a single-level structure
- When accessing `item.json.content`, it's actually accessing the array wrapper

**Solution**:
```
This issue is now fixed in the current version of the workflow.

The Parse and Validate Data node now:
1. Checks if item.json is an array
2. Extracts the first element: item.json[0]
3. Then accesses the content from the extracted object

To fix manually:
1. Edit "Parse and Validate Data" node
2. Add this code after line 10:

   // Handle case where item.json is an array (double-nested structure)
   let responseData = item.json;
   if (Array.isArray(item.json) && item.json.length > 0) {
     responseData = item.json[0];
   }

3. Replace all occurrences of 'item.json' with 'responseData' in the response extraction section
4. Save and test

Or simply update to the latest workflow from the repository.
```

**Verification**:
```bash
# If you have the repository locally:
npm test  # All tests should pass
npm run sync  # Sync fixed code to workflow
# Then import the updated workflow to n8n
```

### "Failed to parse AI response as JSON"

**Symptoms**:
- Error message about JSON parsing
- Workflow fails at "Parse and Validate Data" node
- Error shows partial response text

**Causes & Solutions**:

1. **AI Returned Markdown Instead of JSON**
   ```
   Solution:
   - Already handled in code (strips markdown)
   - If persists, check OpenAI response in execution log
   - Response should be pure JSON, not wrapped in code blocks
   ```

2. **Poor Quality Receipt Photo**
   ```
   User Solutions:
   - Better lighting
   - Higher resolution
   - Focus on total amount
   - Ensure full receipt visible
   ```

3. **OpenAI Model Issue**
   ```
   Solution:
   - Verify using gpt-4-vision-preview or gpt-4-turbo
   - Check model availability in OpenAI dashboard
   - Ensure API key has GPT-4 access
   ```

**Debugging**:
```javascript
// Add to "Parse and Validate Data" node for debugging
console.log('AI Response:', aiResponse);
// Check n8n execution logs for output
```

### "Unexpected end of input" (SyntaxError)

**Symptoms**:
- Error: "Unexpected end of input [line 200]"
- SyntaxError in Parse and Validate Data node (or other custom nodes)
- Workflow fails to execute immediately upon triggering
- Error occurs during code parsing, not execution

**Cause**:
- The workflow JSON contains malformed or incomplete JavaScript code
- Usually caused by an older version of the sync script
- The sync script extracted only part of the node code instead of the complete implementation

**Solution**:
```
This issue is now fixed in the current version of the workflow.

To fix:
1. Update to the latest repository version
2. Run: npm test  # Verify all tests pass
3. Run: npm run sync  # Sync with updated sync script
4. Import the updated workflow into n8n

The sync script now correctly handles multi-function code structures.
```

**Manual Verification**:
```bash
# Check if sync script is updated
grep -A 5 "Extract the actual code from a node JS file" scripts/sync-nodes.js

# Should see: "for n8n Code nodes" in the comment
# Old version said: "removes comments, exports, and function wrapper"
```

**If Issue Persists**:
1. Delete the workflow in n8n completely
2. Re-import from the fresh `workflows/receipt-processing.json`
3. Check execution logs for any remaining syntax errors
4. Verify all 3 custom nodes load without errors:
   - Parse and Validate Data
   - Merge Folder ID
   - Format Error Message

### "Cannot read properties of undefined (reading 'data')"

**Symptoms**:
- Error: "Cannot read properties of undefined (reading 'data') [line 118]"
- TypeError in Parse and Validate Data node
- Workflow fails after OpenAI successfully analyzes the receipt
- Receipt image not uploaded to Google Drive

**Cause**:
- The Langchain OpenAI node returns only the AI's text response and doesn't preserve binary data
- The Parse and Validate Data node was trying to access `item.binary.data` from the current item
- Since the AI node doesn't pass through binary data, `item.binary` was undefined

**Solution**:
```
This issue is now fixed in the current version of the workflow.

The Parse and Validate Data node now:
1. Retrieves binary data from the "Download Receipt" node directly
2. Uses $node['Download Receipt'].binary.data instead of item.binary.data
3. Includes proper null checking with optional chaining
4. Provides clear error message if binary data is missing

To fix manually:
1. Edit "Parse and Validate Data" node
2. Find the line: binary: { data: item.binary.data }
3. Replace with:

   // Get binary data from Download Receipt node
   const downloadReceiptNode = $node['Download Receipt'];
   const binaryData = downloadReceiptNode?.binary?.data;

   if (!binaryData) {
     throw new Error('Receipt image data is missing. The image may not have been downloaded properly.');
   }

   // Then use binaryData in the return statement:
   binary: { data: binaryData }

4. Save and test

Or simply update to the latest workflow from the repository.
```

**Verification**:
```bash
# If you have the repository locally:
npm test  # All 41 tests should pass
npm run sync  # Sync fixed code to workflow
# Then import the updated workflow to n8n
```

**Related Changes**:
- Added regression tests to prevent future issues
- Refactored code with helper function `getBinaryDataFromDownloadNode()`
- Improved error messages for debugging

### "Invalid or missing total_cost in receipt"

**Symptoms**:
- Error about missing total
- Even though receipt has total

**Solutions**:

1. **Receipt Format Issues**
   - Total obscured or faded
   - Non-standard receipt format
   - Handwritten total difficult to read

2. **Improve AI Prompt**
   ```javascript
   // In "Analyze Receipt with AI" node
   // Add to prompt:
   "Focus on finding the final total amount. Look for words like:
   TOTAL, Grand Total, Amount Due, Balance, Final Amount.
   This is REQUIRED - do not return null for total_cost."
   ```

3. **Manual Override**
   ```javascript
   // Temporary fix: Allow manual entry
   // Add node to ask user for total if parsing fails
   ```

### OpenAI Rate Limit Exceeded

**Symptoms**:
- Error: "Rate limit reached"
- Multiple receipts fail in succession

**Solutions**:

1. **Upgrade OpenAI Tier**
   - Visit [platform.openai.com/account/billing](https://platform.openai.com/account/billing)
   - Add credits or upgrade tier

2. **Add Rate Limiting**
   ```javascript
   // Add delay node between receipts
   Wait: 2000ms (2 seconds)
   ```

3. **Batch Processing**
   - Process receipts in batches
   - Add queue system

### Incorrect Category Extraction

**Solutions**:

1. **Improve Category Hints**
   ```javascript
   // Update AI prompt with examples:
   "Category examples:
   - Groceries: supermarkets, food stores (Walmart, Costco, grocery stores)
   - Eating Out: restaurants, cafes, fast food
   - Clothing: clothing stores, shoe stores
   - Transportation: gas stations, parking, tolls, transit
   - Entertainment: movies, concerts, games, subscriptions
   - Healthcare: pharmacy, doctor, medical
   - Utilities: phone, internet, electricity, water
   - Other: anything that doesn't fit above"
   ```

2. **Post-Processing Corrections**
   ```javascript
   // Add node after parsing to auto-correct common mistakes
   const merchantToCategory = {
     'Starbucks': 'Eating Out',
     'Shell': 'Transportation',
     'Costco': 'Groceries',
     // Add more mappings
   };

   if (merchantToCategory[$json.merchant_name]) {
     $json.category = merchantToCategory[$json.merchant_name];
   }
   ```

---

## Google Sheets Issues

### "Spreadsheet not found" Error

**Symptoms**:
- Error when trying to update sheet
- Permission denied messages

**Solutions**:

1. **Wrong Spreadsheet ID**
   ```
   Solution:
   - Get ID from URL:
     https://docs.google.com/spreadsheets/d/1ABC123DEF456/edit
                                           ^^^^^^^^^^^^^^^^
   - Update in ALL Google Sheets nodes
   - Save workflow
   ```

2. **Permission Issues**
   ```
   Solution:
   - Open spreadsheet
   - Click "Share"
   - Add the email from OAuth2 credential
   - Grant "Editor" access
   ```

3. **OAuth2 Not Connected**
   ```
   Solution:
   - Go to Credentials in n8n
   - Find "Google Sheets - Expenses"
   - Click "Connect my account"
   - Re-authorize
   ```

### Sheet Not Auto-Creating for New Month

**Symptoms**:
- First receipt of month fails
- "Sheet not found" error

**Solutions**:

1. **Check Create Sheet Option**
   ```
   In "Append to Google Sheets" node:
   Options > Create Sheet > Enable (check box)
   ```

2. **Manual Sheet Creation**
   ```
   1. Open spreadsheet
   2. Create new sheet
   3. Name it: "January 2025" (format: Month YYYY)
   4. Add headers in Row 1
   ```

3. **Date Format Issue**
   ```javascript
   // Verify in "Parse and Validate Data" node
   const monthNames = ['January', 'February', ...]; // Must match exactly
   ```

### Formulas Not Working in Summary Section

**Symptoms**:
- Summary shows #REF or #VALUE errors
- Totals not calculating

**Solutions**:

1. **Formula Syntax**
   ```
   Verify formulas use correct column references:
   =SUMIF(C:C,"Groceries",F:F)
          ^^^              ^^^
          Category col     Amount col
   ```

2. **Check valueInputMode**
   ```javascript
   // In "Update Summary Section" node
   options: {
     valueInputMode: "USER_ENTERED" // Required for formulas
   }
   ```

3. **Manual Fix**
   ```
   1. Open Google Sheets
   2. Go to Summary section (row 102+)
   3. Manually enter formulas:
      =SUMIF(C:C,"Groceries",F:F)
   4. Drag down to other categories
   ```

### Data Appending to Wrong Row

**Solutions**:

1. **Check Append Mode**
   ```javascript
   // In "Append to Google Sheets" node
   options: {
     useAppend: true // Ensures data goes to next empty row
   }
   ```

2. **Clear Empty Rows**
   ```
   - Open spreadsheet
   - Delete extra empty rows between data and summary
   - Keep data in rows 1-100, summary at 102+
   ```

---

## Google Drive Issues

### "Invalid Value" Error When Checking for Folder (Error 400)

**Symptoms**:
- Error: "Bad request - please check your parameters"
- Error description: "Invalid Value"
- Error location: "q" parameter (query parameter)
- Workflow fails at "Check Drive Folder Exists" node
- Error code: 400

**Example Error**:
```json
{
  "error": {
    "code": 400,
    "message": "Invalid Value",
    "errors": [
      {
        "message": "Invalid Value",
        "domain": "global",
        "reason": "invalid",
        "location": "q",
        "locationType": "parameter"
      }
    ]
  }
}
```

**Cause**:
- The "Check Drive Folder Exists" node had an incorrect parameter name or query expression format
- Google Drive API v3 expects the query parameter to be named `q` (not `queryString`)
- The expression used to construct the query string had incorrect quote escaping

**Solution (Fixed)**:
```
The workflow has been updated with the correct configuration.

The "Check Drive Folder Exists" node now uses:
1. Parameter name: "q" (correct for Google Drive API v3)
2. Correct expression syntax with proper quote escaping:
   {{ 'name=\'' + $json.folder_name + '\' and mimeType=\'application/vnd.google-apps.folder\' and trashed=false' }}

To apply the fix:
1. Update to the latest workflow from the repository
2. Import the updated workflows/receipt-processing.json into n8n
3. Test by sending a receipt photo

The query string will now correctly construct:
name='Expenses_November_2025' and mimeType='application/vnd.google-apps.folder' and trashed=false
```

**Verification**:
```
After importing the fixed workflow:
1. Send a test receipt photo via Telegram
2. The workflow should successfully search for/create the monthly folder
3. No "Invalid Value" error should occur at the "Check Drive Folder Exists" node
```

### "fields.join is not a function" Error (TypeError)

**Symptoms**:
- Error: "TypeError: fields.join is not a function"
- Workflow fails at "Check Drive Folder Exists" or "Check Spreadsheet Exists" node
- Error occurs in Google Drive node's internal prepareQueryString function
- No Telegram error notification sent to user

**Example Error**:
```json
{
  "errorMessage": "fields.join is not a function",
  "errorDetails": {},
  "n8nDetails": {
    "n8nVersion": "1.118.2 (Self Hosted)",
    "stackTrace": [
      "TypeError: fields.join is not a function",
      "    at prepareQueryString (/usr/local/lib/node_modules/n8n/node_modules/.../utils.ts:13:25)",
      "    at ExecuteContext.execute (...search.operation.ts:327:40)",
      ...
    ]
  }
}
```

**Root Cause**:
The Google Drive node (v3) expects the `fields` parameter to be passed in a specific format or not at all. The workflow was incorrectly passing `fields` as a string in the options object:
```json
"options": {
  "fields": "files(id, name)"  // ❌ This causes the error
}
```

The internal Google Drive helper code tries to call `.join()` on this value, which fails because strings don't have a `.join()` method (only arrays do).

**Solution**:
```
The workflow has been updated to remove the problematic fields parameter.

The "Check Drive Folder Exists" and "Check Spreadsheet Exists" nodes now use:
"options": {}  // Empty options - fields are returned by default

To apply the fix:
1. Update to the latest version from the repository
2. Import the updated workflows/receipt-processing.json into n8n
3. Test by sending a receipt photo
4. The workflow should now complete successfully without errors
```

**Why Error Notifications Weren't Sent**:
The error handler has been improved to:
1. Specifically recognize this error pattern
2. Send user-friendly Telegram notifications for Google Drive configuration errors
3. Validate that chat_id is available before attempting to send messages
4. Throw descriptive errors in n8n logs if notifications can't be sent

**Verification**:
```bash
# After importing the latest version:
1. Send a test receipt photo via Telegram
2. The workflow should successfully check for/create folders and spreadsheets
3. If any errors occur, you should receive a Telegram notification
4. No "fields.join is not a function" error should occur
```

**If You Still See This Error**:
```
1. Verify you're using the latest workflow:
   - Check README.md for current version
   - Re-download workflows/receipt-processing.json
   - Delete old workflow in n8n
   - Import fresh workflow
   - Reconfigure credentials

2. Check node configuration:
   - Open "Check Drive Folder Exists" node
   - Verify "options" is empty: {}
   - Same for "Check Spreadsheet Exists" node

3. Check n8n version:
   - This workflow requires n8n v1.0 or later
   - Update n8n if needed: npm install -g n8n@latest
```

### Folder Not Creating Automatically

**Symptoms**:
- Upload fails with "folder not found"
- Receipts not organizing by month

**Solutions**:

1. **Check Folder Creation Logic**
   ```javascript
   // In "Folder Needs Creation?" IF node
   Condition: $json.length === 0
   // Should create if no folders found
   ```

2. **Drive API Permissions**
   ```
   Solution:
   - Go to Google Cloud Console
   - APIs & Services > Google Drive API
   - Ensure it's ENABLED
   - Check quota usage
   ```

3. **OAuth Scope Issue**
   ```
   Required scope:
   https://www.googleapis.com/auth/drive.file

   Solution:
   - Reconnect Google Drive credential
   - Ensure scope is granted during authorization
   ```

### Receipt Upload Fails

**Solutions**:

1. **Storage Quota Exceeded**
   ```
   Check: https://drive.google.com/settings/storage

   Solutions:
   - Delete old files
   - Upgrade Google storage
   - Use compression
   ```

2. **File Size Too Large**
   ```
   Telegram photo limit: 10 MB (usually fine)

   If needed, add compression:
   // In Download Receipt node
   options: {
     compression: true
   }
   ```

3. **Invalid Parent Folder ID**
   ```
   Debug:
   - Check "Merge Folder ID" node output
   - Verify folder_id is correct format
   - Test manual upload to folder
   ```

### Receipt Links Not Working in Sheet

**Symptoms**:
- Sheet shows link but doesn't work
- "Access denied" when clicking

**Solutions**:

1. **Drive Sharing Settings**
   ```
   Two options:

   A) Anyone with link (easier):
   - Right-click folder in Drive
   - Get link > Anyone with link can view

   B) Specific people (more secure):
   - Share with each user individually
   ```

2. **Link Format**
   ```javascript
   // Verify in upload response
   $json.webViewLink // Should be present

   // Should look like:
   https://drive.google.com/file/d/FILE_ID/view
   ```

---

## Gmail / Email Issues

### Weekly Summary Not Arriving

**Symptoms**:
- Monday morning, no email
- Workflow shows as executed

**Solutions**:

1. **Check Spam/Junk Folder**
   ```
   - Check spam folder
   - Mark as "Not Spam"
   - Add sender to contacts
   ```

2. **Verify Email Address**
   ```javascript
   // In "Send Weekly Summary Email" node
   sendTo: "correct-email@example.com" // Double-check spelling
   ```

3. **No Expenses This Week**
   ```
   Workflow only sends if expenses exist in past 7 days

   Check:
   - "Has Expenses?" IF node
   - Ensure date range is correct
   - Manually execute workflow to see path taken
   ```

4. **Gmail API Quota**
   ```
   Check: Google Cloud Console > APIs & Services > Gmail API > Quotas

   Default limit: 50 emails/day (usually plenty)
   ```

### Email Formatting Issues

**Symptoms**:
- Email appears as plain text
- No colors or tables

**Solutions**:

1. **Email Client Compatibility**
   ```
   Some email clients block HTML by default

   Solutions:
   - Enable HTML emails in settings
   - Use Gmail web interface
   - Check "Format Email Content" node for HTML validity
   ```

2. **HTML Syntax Errors**
   ```javascript
   // Validate HTML
   // Check for unclosed tags, quotes
   // Test with: https://validator.w3.org/
   ```

### Wrong Date Range in Summary

**Solutions**:

```javascript
// In "Calculate Date Range" node
// Verify date calculation

const now = new Date();
const sevenDaysAgo = new Date(now);
sevenDaysAgo.setDate(now.getDate() - 7); // Check this is correct

// Debug by adding:
console.log('Start:', sevenDaysAgo);
console.log('End:', now);
```

---

## Workflow Execution Issues

### Workflow Not Executing at All

**Checklist**:
- [ ] Workflow is activated (toggle ON)
- [ ] All credentials are connected (green checkmarks)
- [ ] n8n instance is running
- [ ] No credential expiration
- [ ] Check n8n logs for errors

**For Self-Hosted**:
```bash
# Check n8n logs
docker logs n8n

# Or if running with npm:
# Check console output
```

### Execution Hangs/Times Out

**Solutions**:

1. **Increase Timeout**
   ```javascript
   // In workflow settings
   Settings > Execution Timeout: 300 (5 minutes)
   ```

2. **Check Specific Node**
   ```
   - Review execution log
   - Find which node is hanging
   - Common culprits: OpenAI, Google Drive upload
   ```

3. **Network Issues**
   ```
   - Test internet connection
   - Check if APIs are down:
     - https://status.openai.com/
     - https://www.google.com/appsstatus/
   ```

### Partial Execution / Skipped Nodes

**Causes**:
- IF node condition not met
- Error occurred but caught
- Wrong node connection

**Debugging**:
```
1. Open workflow
2. Click "Execute Workflow"
3. Review execution path
4. Check which nodes ran (green) vs skipped (gray)
5. Inspect IF node conditions
```

### Error: "Workflow has no active trigger"

**Solution**:
```
For Telegram workflow:
- Must have active Telegram Trigger node
- Workflow must be saved and activated

For Weekly Summary:
- Must have Schedule Trigger node
- Verify cron expression is valid
```

---

## Data Quality Issues

### Merchant Name Incorrect

**Common Issues**:
- Returns "Unknown Merchant"
- Abbreviated or incomplete

**Solutions**:

1. **Photo Quality**
   - Ensure merchant name is visible
   - Top of receipt often has store name

2. **Post-Processing Cleanup**
   ```javascript
   // Add to "Parse and Validate Data"
   let merchant = expenseData.merchant_name;

   // Clean up common issues
   merchant = merchant.replace(/[^a-zA-Z0-9\s]/g, ''); // Remove special chars
   merchant = merchant.trim();
   merchant = merchant.substring(0, 50); // Limit length

   expenseData.merchant_name = merchant || 'Unknown Merchant';
   ```

### Date Extraction Issues

**Solutions**:

1. **Use Current Date as Fallback**
   ```javascript
   // Already implemented
   expenseData.date = expenseData.date || new Date().toISOString().split('T')[0];
   ```

2. **Date Format Validation**
   ```javascript
   // Add validation
   const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(expenseData.date);
   if (!isValidDate) {
     expenseData.date = new Date().toISOString().split('T')[0];
   }
   ```

### Currency Always Shows as CAD

**Solution**:

Update default in "Parse and Validate Data":
```javascript
expenseData.currency = expenseData.currency || 'USD'; // Change default
```

Or improve AI prompt:
```
"Detect currency from receipt. Look for currency symbols ($, €, £) or codes (USD, CAD, EUR, GBP)."
```

---

## Performance Issues

### Slow Receipt Processing

**Normal Times**:
- Telegram download: 1-2 seconds
- OpenAI analysis: 5-10 seconds
- Google operations: 2-4 seconds
- **Total: 10-20 seconds is normal**

**If Slower**:

1. **OpenAI API Slow**
   ```
   - Check status.openai.com
   - Try different model if available
   - Consider caching for duplicate receipts
   ```

2. **Large Spreadsheet**
   ```
   - If >1000 rows, performance may degrade
   - Solution: Archive old months to new spreadsheet
   - Keep only current year in main sheet
   ```

3. **Network Latency**
   ```
   - Check internet speed
   - Consider n8n instance location closer to APIs
   ```

### Weekly Summary Takes Too Long

**Solutions**:

1. **Limit Data Range**
   ```javascript
   // In Google Sheets read operation
   options: {
     range: "A2:H100" // Limit rows read
   }
   ```

2. **Index Summaries**
   ```
   Instead of reading all data weekly:
   - Store daily totals in separate sheet
   - Summary reads only 7 rows instead of all transactions
   ```

---

## Getting Help

If your issue isn't covered here:

### 1. Check n8n Execution Logs

```
1. Open workflow in n8n
2. Click "Executions" tab
3. Find failed execution
4. Click to view details
5. Check each node's input/output
6. Look for error messages
```

### 2. Enable Debug Mode

```javascript
// Add Function node after problematic node
console.log('Debug data:', JSON.stringify($input.all(), null, 2));
return $input.all();
```

### 3. Test Components Individually

```
- Test Telegram bot separately: /getMe
- Test OpenAI API: curl request
- Test Google APIs: Google Cloud Console playground
- Test each workflow node: manual execution
```

### 4. Community Support

- [n8n Community Forum](https://community.n8n.io/)
- [n8n GitHub Issues](https://github.com/n8n-io/n8n/issues)
- [OpenAI Community](https://community.openai.com/)
- Stack Overflow (tag: n8n)

### 5. Report Bug

If you found a bug in the workflows:
1. Check existing GitHub issues
2. Create detailed bug report with:
   - Steps to reproduce
   - Expected vs actual behavior
   - Error messages
   - n8n version
   - Workflow execution log

---

**Still stuck?** Open an issue on the [GitHub repository](https://github.com/yourusername/expense-tracker-n8n/issues) with details.
