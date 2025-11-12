# Debug Logging Guide

This guide explains how to use the debug logging feature to troubleshoot issues in your n8n expense tracker workflows.

## Overview

The sync script can inject detailed debug logging into your custom code nodes. These logs help you understand:
- What data is flowing through the workflow
- Where errors are occurring
- What state the code is in before failures
- How OpenAI responses are being processed

## Quick Start

### Enable Debug Logging

```bash
# Sync workflow with debug logs
npm run sync:debug
```

### Import to n8n

1. Open n8n web interface
2. Go to your workflow
3. Click menu → "Import from File"
4. Select `workflows/receipt-processing.json`
5. Test the workflow

### View Logs

1. Run the workflow in n8n
2. Open the execution in n8n
3. Click on any Code node to see its output
4. Look for `[DEBUG]` prefixed messages

### Disable Debug Logging

```bash
# Sync clean version without logs
npm run sync
```

Then re-import the workflow to n8n.

## What Gets Logged

### Execution Flow

```javascript
[DEBUG] 2025-11-10T10:30:45.123Z Parse And Validate: Execution started
[DEBUG] 2025-11-10T10:30:47.456Z Parse And Validate: Returning result
```

### Variable States

```javascript
[DEBUG] 2025-11-10T10:30:45.234Z Parse And Validate: AI response extracted {
  type: "string",
  length: 234,
  preview: "```json\n{\n  \"total_cost\": 45.28..."
}

[DEBUG] 2025-11-10T10:30:45.345Z Parse And Validate: Expense data parsed {
  total_cost: 45.28,
  currency: "CAD",
  category: "Groceries",
  merchant_name: "Loblaws",
  date: "2022-11-25"
}
```

### Error Context

```javascript
[DEBUG] 2025-11-10T10:30:45.567Z Parse And Validate: About to throw error {
  message: "No valid text response from OpenAI. Structure: {...}"
}

[DEBUG] 2025-11-10T10:30:45.678Z Parse And Validate: Error caught {
  error: "No valid text response from OpenAI",
  stack: "Error: No valid text response...\n    at ..."
}
```

### Processing Steps

```javascript
[DEBUG] 2025-11-10T10:30:45.789Z Parse And Validate: Entering try block
[DEBUG] 2025-11-10T10:30:45.890Z Merge Folder Id: Folder ID determined {folderId: "abc123"}
[DEBUG] 2025-11-10T10:30:46.001Z Format Error: Error message formatted {errorMessage: "..."}
```

## Debugging Common Issues

### Issue: Receipt Parsing Fails

**Enable debug logs and look for:**

1. **AI response structure**:
   ```
   [DEBUG] ... AI response extracted {type: "object", length: undefined, preview: undefined}
   ```
   This indicates the response isn't a string - might be the wrong structure.

2. **Array vs Object**:
   ```
   [DEBUG] ... {isArray: true, arrayLength: 1}
   ```
   Shows if OpenAI returned nested array structure.

3. **JSON parsing**:
   ```
   [DEBUG] ... About to throw error {message: "Failed to parse AI response as JSON"}
   ```
   Check the preview to see what OpenAI actually returned.

### Issue: Folder ID Not Found

**Look for:**

```
[DEBUG] ... Folder ID determined {folderId: undefined}
```

This tells you whether the folder check or create operation returned an ID.

### Issue: Error Messages Not Formatted

**Check the error flow**:

```
[DEBUG] ... Format Error: Execution started
[DEBUG] ... Format Error: Error message formatted {errorMessage: "..."}
```

Verify the error is reaching the format node and what message was generated.

### Issue: Intermittent Failures

**Run multiple times with debug logs to see:**

- Does the AI response structure change between runs?
- Are there timeout issues (check timestamps)?
- Is data missing in some executions but not others?

## Advanced Usage

### Custom Debug Points

You can add your own debug logs to the node code before syncing:

```javascript
// In nodes/parse-and-validate.js

// Add custom debug log
console.log('[CUSTOM]', new Date().toISOString(), 'My debug message', {myData});

// Then sync
// npm run sync:debug
```

### Filtering Logs

In n8n execution logs:

1. **Find all debug logs**: Search for `[DEBUG]`
2. **Find specific node**: Search for `Parse And Validate:`
3. **Find errors**: Search for `Error caught` or `About to throw`
4. **Find specific operation**: Search for `AI response extracted`

### Comparing Logs

To compare debug vs production:

```bash
# 1. Run with debug logs
npm run sync:debug
# Import and run workflow, save execution log

# 2. Run without debug logs
npm run sync
# Import and run workflow, compare behavior
```

## Log Injection Details

The sync script automatically injects logs at these points:

1. **Start of execution**: When the node begins running
2. **After variable assignments**: When key variables are set
   - `aiResponse` - AI response extraction
   - `expenseData` - Parsed expense data
   - `folderId` - Folder ID determination
   - `errorMessage` - Error message formatting
3. **Before throw statements**: Before errors are thrown
4. **In catch blocks**: When errors are caught
5. **Try block entry**: When entering try-catch blocks
6. **Before return**: When returning results

## Performance Impact

Debug logging adds:
- **Execution time**: Minimal (~5-10ms per log)
- **Log storage**: n8n stores execution logs (a few KB per run)
- **Code size**: ~20-30% larger code in workflow JSON

**Recommendation**: Only use debug logs when actively troubleshooting. Disable for normal production use.

## Best Practices

### DO

✅ Enable debug logs when investigating an issue
✅ Save execution logs before disabling debug mode
✅ Disable debug logs after resolving the issue
✅ Use debug logs to understand OpenAI response changes
✅ Share debug logs when reporting issues

### DON'T

❌ Leave debug logs enabled in production permanently
❌ Expose sensitive data in logs (API keys, personal info)
❌ Rely on debug logs for normal monitoring (use n8n's built-in monitoring)
❌ Edit the injected debug code directly in n8n (changes will be overwritten)

## Troubleshooting Debug Logs

### Logs Not Appearing

**Problem**: Ran `npm run sync:debug` but no logs in n8n.

**Solutions**:
1. Verify you imported the workflow after syncing
2. Check n8n execution output (not just workflow output)
3. Look in the Code node execution details
4. Ensure the node actually executed (check workflow path)

### Too Many Logs

**Problem**: Too much output, hard to find relevant info.

**Solution**:
- Search for `[DEBUG]` in n8n logs
- Filter by node name (e.g., "Parse And Validate:")
- Focus on logs just before errors
- Look at timestamps to see slow operations

### Logs Show Unexpected Data

**Problem**: Debug logs reveal data isn't what you expected.

**Solution**:
- This is the point of debug logs!
- Use the information to fix the node code in `nodes/` directory
- Update tests to cover the unexpected case
- Sync and test again

## Examples

### Example 1: Debugging OpenAI Response Structure

```bash
# 1. Enable debug logs
npm run sync:debug

# 2. Import to n8n and run workflow

# 3. Check execution log
[DEBUG] 2025-11-10T10:30:45.234Z Parse And Validate: AI response extracted {
  type: "object",
  length: undefined,
  preview: undefined
}
```

**Analysis**: Response is an object, not a string. Need to check if it's an array.

**Fix**: The code now checks `if (Array.isArray(item.json))` - this was the bug!

### Example 2: Tracking Execution Time

```bash
[DEBUG] 2025-11-10T10:30:45.123Z Parse And Validate: Execution started
[DEBUG] 2025-11-10T10:30:45.234Z Parse And Validate: AI response extracted...
[DEBUG] 2025-11-10T10:30:45.345Z Parse And Validate: Expense data parsed...
[DEBUG] 2025-11-10T10:30:47.456Z Parse And Validate: Returning result
```

**Analysis**: Total execution time = 2.333 seconds. Most time spent between parsing data and returning (2 seconds) - that's the Date/folder name generation logic.

### Example 3: Understanding Error Flow

```bash
[DEBUG] 2025-11-10T10:30:45.123Z Parse And Validate: Execution started
[DEBUG] 2025-11-10T10:30:45.234Z Parse And Validate: AI response extracted {type: "undefined"...}
[DEBUG] 2025-11-10T10:30:45.345Z Parse And Validate: About to throw error {
  message: "No valid text response from OpenAI"
}
[DEBUG] 2025-11-10T10:30:45.456Z Format Error: Execution started
[DEBUG] 2025-11-10T10:30:45.567Z Format Error: Error caught {
  error: "No valid text response from OpenAI",
  stack: "..."
}
```

**Analysis**: Error was caught and formatted correctly. User received helpful error message.

## Related Documentation

- [Main README](../README.md) - Project overview
- [nodes/README.md](../nodes/README.md) - Node development guide
- [Troubleshooting Guide](troubleshooting.md) - Common issues
- [Setup Guide](setup-guide.md) - Initial setup

## Questions?

If you have questions about debug logging:
- Check n8n execution logs first
- Review the logs to understand what's happening
- Compare with expected behavior
- Open a GitHub issue with debug logs if you find a bug

---

**Remember**: Always disable debug logs after troubleshooting with `npm run sync`!
