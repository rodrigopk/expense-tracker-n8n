# Custom Code Nodes

This directory contains the JavaScript code for custom code nodes used in the n8n workflows. Each file corresponds to a specific Code node in the workflow.

## Architecture

Custom code nodes are extracted into separate JS files for better maintainability, testability, and version control. The code is automatically synced back to the workflow JSON files using the sync script.

### Benefits

- **Version Control**: Track changes to node logic over time
- **Testing**: Write and run unit tests for each node
- **Code Review**: Review node logic independently of workflow structure
- **Documentation**: Document each node's purpose and behavior
- **Reusability**: Share common logic across nodes

## Available Nodes

### 1. Parse and Validate Data (`parse-and-validate.js`)

**Node ID**: `parse-and-validate`
**Workflow Node Name**: Parse and Validate Data

**Purpose**: Parses the AI response from OpenAI Vision API and validates expense data. Extracts JSON from the response, validates required fields, and prepares data for storage.

**Input**: OpenAI Vision API response with receipt data
**Output**: Validated expense data with additional metadata (sheet name, folder name, filename)

**Key Features**:
- Handles multiple response structures (nested arrays, direct objects)
- Removes markdown code block formatting
- Validates required fields (total_cost)
- Applies default values for missing fields
- Generates month-based folder and sheet names
- Creates unique filenames with timestamps
- Formats card details for display

**Fixed Issues**:
- Now properly handles double-nested array structure from OpenAI Langchain node
- Added better error messages with debugging information
- Improved response structure detection

### 2. Merge Folder ID (`merge-folder-id.js`)

**Node ID**: `merge-folder-id`
**Workflow Node Name**: Merge Folder ID

**Purpose**: Merges folder ID from either the folder check or folder creation operation.

**Input**: Previous node data (Parse and Validate Data)
**Output**: Same data with added folder_id field

**Key Features**:
- Handles two workflow paths: existing folder or newly created folder
- Preserves all data from previous node
- Maintains binary data (receipt image)

### 3. Preserve Binary After Check (`preserve-binary-after-check.js`) 🆕

**Node ID**: `preserve-binary-after-check`
**Workflow Node Name**: Preserve Binary After Check

**Purpose**: Preserves binary data after Google Drive check operations. Google Drive nodes don't pass through binary data from previous nodes, so this node explicitly retrieves and merges the receipt binary data to ensure it's available for upload.

**Input**: Google Drive check results from "Check Spreadsheet Exists"
**Output**: Merged data (check results + original data + binary)

**Key Features**:
- Retrieves binary data from "Merge Folder ID" node (where it's preserved)
- Merges spreadsheet check results with original expense data
- Validates binary data exists before proceeding
- Adds `files_count` field for easier IF condition checking
- Critical fix for "Received undefined" error at upload

**When It Runs**:
- After "Check Spreadsheet Exists" node
- Before "Spreadsheet Needs Creation?" IF node
- On EVERY workflow execution

**Why It's Needed**:
Google Drive nodes (like "Check Spreadsheet Exists") only output their own response data (e.g., search results) and don't preserve binary data from previous nodes. Without this node, the receipt image would be lost when checking if a spreadsheet exists, causing upload failures.

**Data Flow**:
```
Input (from Google Drive check):
{
  json: { files: [...] }
  // No binary data!
}

Output (merged with binary):
{
  json: {
    ...originalData,  // merchant, category, etc.
    files: [...],     // spreadsheet check results
    files_count: 1    // for IF condition
  },
  binary: {
    data: <receipt>   // preserved from Merge Folder ID
  }
}
```

### 4. Prepare Spreadsheet Data (`prepare-spreadsheet-data.js`)

**Node ID**: `prepare-spreadsheet-data`
**Workflow Node Name**: Prepare Spreadsheet Data

**Purpose**: Prepares binary data for creating a new Google Sheets spreadsheet. Creates a minimal CSV file that will be uploaded to Google Drive and converted to a Google Sheets file.

**Input**: Data from Merge Folder ID node (json + binary)
**Output**: Same JSON data with CSV binary data for spreadsheet creation

**Key Features**:
- Creates blank CSV file with expense tracking headers
- Converts CSV to base64-encoded binary data
- Preserves receipt image binary data for later upload
- Only executes when new spreadsheet needs to be created

**When It Runs**:
- Triggered when "Check Spreadsheet Exists" returns no results
- Before "Create Spreadsheet File" node
- Part of the new spreadsheet creation flow

**CSV Structure**:
```csv
Date,Merchant,Category,Payment Method,Card Details,Amount,Receipt Link,Running Total
```

**Fixed Issues**:
- Resolves "This operation expects the node's input data to contain a binary file 'data'" error
- Ensures binary data is available for Google Drive upload operation
- Properly manages binary data flow in the workflow

### 5. Merge Spreadsheet ID (`merge-spreadsheet-id.js`)

**Node ID**: `merge-spreadsheet-id`
**Workflow Node Name**: Merge Spreadsheet ID

**Purpose**: Merges spreadsheet ID from either the spreadsheet check or spreadsheet creation operation, and intelligently retrieves receipt binary data from multiple possible sources.

**Input**: Data from either "Check Spreadsheet Exists" or "Create Spreadsheet File"
**Output**: Same data with added spreadsheet_id and spreadsheet_name fields, plus receipt binary data

**Key Features**:
- Handles two workflow paths: existing spreadsheet or newly created spreadsheet
- Intelligent binary data retrieval with 4-level priority fallback
- Preserves all data from previous nodes
- Ensures receipt image is always available for upload to Google Drive

**Binary Data Retrieval Priority**:
1. Current item's `binary.receipt` (from Prepare Spreadsheet Data)
2. Current item's `binary.data` (when spreadsheet already exists)
3. Prepare Spreadsheet Data node's `binary.receipt` (fallback)
4. Merge Folder ID node's `binary.data` (original source fallback)

**When It Runs**:
- After both "Check Spreadsheet Exists" and "Create Spreadsheet File" paths converge
- Before "Upload Receipt to Drive" node
- Critical point where binary data must be correctly retrieved

**Fixed Issues**:
- Resolves "The first argument must be of type string or an instance of Buffer... Received undefined" error
- Fixes binary data loss when creating new spreadsheets
- Ensures receipt uploads work reliably in all workflow scenarios
- Added comprehensive error handling for missing binary data

**Test Coverage**: 10 unit tests covering all scenarios and edge cases

### 6. Format Error Message (`format-error.js`)

**Node ID**: `format-error`
**Workflow Node Name**: Format Error Message

**Purpose**: Simplified error handler that always sends a generic error message to users while logging detailed error information to the console for debugging.

**Input**: Error object from failed node
**Output**: User-friendly error message with chat context

**Key Features**:
- Sends single generic error message to users (no internal details exposed)
- Logs detailed error information to console with timestamps
- Safely extracts chat ID from multiple fallback sources
- Handles processing message ID if available
- Preserves full error details for internal debugging

**Error Message**:
All users receive: "Sorry, something went wrong while processing your receipt. Please try again. If the problem persists, please contact support."

**Console Logging**:
- Detailed errors logged with [ERROR] prefix
- Includes timestamp, error message, and full error object
- Visible in n8n execution logs

**Fixed Issues**:
- Ensures error notifications are always sent to users
- Simplifies error handling logic (was 8 different messages, now 1)
- More consistent user experience
- Better separation between user-facing and admin-facing information

## Making Changes

### 1. Edit the Node Code

Edit the JavaScript file in the `nodes/` directory:

```bash
vim nodes/parse-and-validate.js
```

### 2. Run Tests

Always run tests before syncing:

```bash
npm test
```

Or run tests in watch mode while developing:

```bash
npm test:watch
```

### 3. Sync to Workflow

After tests pass, sync the changes to the workflow:

```bash
npm run sync
```

This will:
1. Run all tests to ensure code quality
2. Extract the code from JS files
3. Update the workflow JSON file
4. Provide next steps for deployment

### 4. Check What Needs Syncing

To see which nodes have changes without syncing:

```bash
npm run sync:check
```

### 5. Debug Logging

When troubleshooting production issues, enable debug logging:

```bash
# Sync with debug logs enabled
npm run sync:debug
```

This injects detailed logging into the workflow code:

**What gets logged:**
- Execution start/end timestamps
- Variable values at key steps (aiResponse, expenseData, folderId, etc.)
- Error context (state before errors, error messages, stack traces)
- Processing flow (entering try blocks, returning results)
- Data previews (first 100 chars of responses, data structures)

**Log format:**
```javascript
[DEBUG] 2025-11-10T10:30:45.123Z Parse And Validate: Execution started
[DEBUG] 2025-11-10T10:30:45.234Z Parse And Validate: AI response extracted {type: "string", length: 234, preview: "```json..."}
[DEBUG] 2025-11-10T10:30:45.345Z Parse And Validate: Expense data parsed {total_cost: 45.28, currency: "CAD", ...}
```

**Where to see logs:**
- n8n web interface → Workflow execution → Execution log
- Each Code node shows its console.log output
- Filter by "[DEBUG]" to find debug messages

**After debugging:**
```bash
# Remove debug logs and sync clean version
npm run sync
```

**Use cases:**
- Investigating intermittent failures
- Understanding why receipts are being parsed incorrectly
- Debugging response structure changes from OpenAI
- Capturing state leading to errors

### 6. Import to n8n

After syncing, import the updated workflow into n8n:

1. Open n8n web interface
2. Go to Workflows
3. Open "Receipt Processing - Expense Tracker"
4. Click the three dots menu → "Import from File"
5. Select `workflows/receipt-processing.json`
6. Confirm the import
7. Test the workflow

## Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test:watch

# Run tests with coverage report
npm test:coverage
```

### Writing Tests

Tests are located in the `tests/` directory. Each node should have a corresponding test file:

- `tests/parse-and-validate.test.js`
- `tests/merge-folder-id.test.js`
- `tests/format-error.test.js`

Test structure:

```javascript
const nodeFunction = require('../nodes/node-name');

describe('Node Name', () => {
  test('should do something', () => {
    const mockInput = createMockInput(/* ... */);
    const mockNode = createMockNode(/* ... */);

    const result = nodeFunction(mockInput, mockNode);

    expect(result[0].json.someField).toBe(expectedValue);
  });
});
```

## Code Structure

Each node file follows this structure:

```javascript
/**
 * Node Name
 * ID: node-id
 *
 * Description of what the node does
 */

function nodeName($input, $node) {
  // Node logic here

  return [{
    json: { /* output data */ },
    binary: { /* optional binary data */ }
  }];
}

module.exports = nodeName;
```

## Adding New Nodes

To add a new custom code node:

1. **Create the JS file** in `nodes/`:
   ```bash
   touch nodes/new-node.js
   ```

2. **Write the node code** following the structure above

3. **Create tests** in `tests/`:
   ```bash
   touch tests/new-node.test.js
   ```

4. **Add mapping** in `scripts/sync-nodes.js`:
   ```javascript
   const NODE_MAPPINGS = [
     // ... existing mappings
     {
       id: 'new-node-id',
       file: 'new-node.js',
       name: 'New Node Name'
     }
   ];
   ```

5. **Run tests and sync**:
   ```bash
   npm test
   npm run sync
   ```

## Best Practices

1. **Always write tests first** (TDD approach)
2. **Document your code** with clear comments
3. **Handle edge cases** and error scenarios
4. **Keep functions focused** on a single responsibility
5. **Use descriptive variable names**
6. **Validate inputs** before processing
7. **Provide helpful error messages**
8. **Test before syncing** to ensure quality

## Troubleshooting

### Tests Fail

If tests fail, the sync script will not update the workflow. Fix the failing tests before syncing:

```bash
npm test
# Fix the failing tests
npm test
npm run sync
```

### Sync Script Errors

If the sync script encounters errors:

1. Check that node IDs match between the JS file and workflow
2. Verify the workflow JSON file exists
3. Ensure the node file has the correct structure
4. Check console output for specific error messages

### Workflow Import Issues

If the workflow doesn't work after import:

1. Check that you imported the correct workflow file
2. Verify credentials are still configured
3. Test each node individually in n8n
4. Check n8n execution logs for errors

## Contributing

When contributing changes to node code:

1. Create a feature branch
2. Make your changes to the JS files
3. Write/update tests
4. Run tests to ensure they pass
5. Sync to workflow
6. Test the workflow in n8n
7. Commit both the JS files and the updated workflow JSON
8. Open a pull request

## Related Documentation

- [Main README](../README.md)
- [Setup Guide](../docs/setup-guide.md)
- [Troubleshooting Guide](../docs/troubleshooting.md)
