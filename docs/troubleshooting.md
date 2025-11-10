# Troubleshooting Guide - Expense Tracker

Comprehensive solutions to common issues you may encounter with the expense tracking workflows.

## Table of Contents

1. [Telegram Issues](#telegram-issues)
2. [OpenAI / Receipt Analysis Issues](#openai--receipt-analysis-issues)
3. [Google Sheets Issues](#google-sheets-issues)
4. [Google Drive Issues](#google-drive-issues)
5. [Gmail / Email Issues](#gmail--email-issues)
6. [Workflow Execution Issues](#workflow-execution-issues)
7. [Data Quality Issues](#data-quality-issues)
8. [Performance Issues](#performance-issues)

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

### Bot Responds Slowly

**Solutions**:
- OpenAI API may be slow (normal: 5-10 seconds)
- Check n8n execution history for bottlenecks
- Verify internet connection speed
- Consider upgrading OpenAI tier for faster responses

---

## OpenAI / Receipt Analysis Issues

### "Failed to parse AI response as JSON"

**Symptoms**:
- Error message about JSON parsing
- Workflow fails at "Parse and Validate Data" node

**Causes & Solutions**:

1. **AI Returned Markdown Instead of JSON**
   ```
   Solution:
   - Already handled in code (strips markdown)
   - If persists, check OpenAI response in execution log
   - May need to update prompt to emphasize "NO markdown"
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
