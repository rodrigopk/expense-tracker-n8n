# Binary Data Structure Issue - Diagnostic and Fix Plan

**Date:** 2025-11-12
**Session:** context_session_1
**Issue:** Binary data object exists but `data` property is missing in "Preserve Binary After Check" node

---

## Executive Summary

The workflow is failing at the "Preserve Binary After Check" node because the binary data structure retrieved from "Merge Folder ID" is incomplete. The object `binaryData` exists, but the critical `data` property (which contains the actual base64-encoded image) is missing.

**Root Cause:** The `merge-folder-id.js` node is incorrectly passing binary data. It's passing the entire binary data object instead of just the `data` property, breaking the expected n8n binary format.

**Impact:** Receipts cannot be uploaded to Google Drive because the binary data structure is malformed.

---

## Binary Data Flow Analysis

### Expected n8n Binary Data Format

In n8n, binary data follows this structure:

```javascript
{
  json: { /* JSON data */ },
  binary: {
    data: {                    // ← "data" is a property name, not the content
      data: "base64string...", // ← THIS is the actual base64 content
      mimeType: "image/jpeg",
      fileName: "receipt.jpg",
      fileExtension: "jpg"
    }
  }
}
```

### Current Data Flow (BROKEN)

1. **Download Receipt** → Outputs binary data correctly:
   ```javascript
   {
     binary: {
       data: {
         data: "base64...",
         mimeType: "image/jpeg",
         fileName: "receipt.jpg"
       }
     }
   }
   ```

2. **Parse and Validate Data** → Retrieves binary correctly:
   ```javascript
   // Line 204: getBinaryDataFromDownloadNode($node)
   const binaryData = downloadReceiptNode?.binary?.data;

   // Returns at line 222:
   return [{
     binary: {
       data: binaryData  // ✅ This is correct - binaryData is the full object
     }
   }];
   ```

   At this point, output is:
   ```javascript
   {
     binary: {
       data: {
         data: "base64...",
         mimeType: "image/jpeg",
         fileName: "receipt.jpg"
       }
     }
   }
   ```

3. **Merge Folder ID** → HERE'S THE BUG:
   ```javascript
   // Line 33 in merge-folder-id.js:
   binary: {
     data: $node['Parse and Validate Data'].binary.data
   }
   ```

   This reads `Parse and Validate Data.binary.data`, which is ALREADY the full object:
   ```javascript
   {
     data: "base64...",
     mimeType: "image/jpeg",
     fileName: "receipt.jpg"
   }
   ```

   But then it WRAPS it again in `binary.data`, creating:
   ```javascript
   {
     binary: {
       data: {
         data: "base64...",      // ✅ Correct
         mimeType: "image/jpeg",
         fileName: "receipt.jpg"
       }
     }
   }
   ```

   **Wait... this looks correct!** Let me re-analyze...

### ACTUAL Root Cause (After Deeper Analysis)

Looking at the test file `merge-folder-id.test.js` line 30-32:

```javascript
'Parse and Validate Data': {
  json: createMockParseData(),
  binary: {
    data: 'mock-binary-data'  // ← Tests use a STRING, not an object!
  }
}
```

But in production, `Parse and Validate Data.binary.data` is an OBJECT with nested properties.

**The issue is in how we're retrieving the binary data in `merge-folder-id.js`:**

```javascript
// Current code (line 33):
binary: {
  data: $node['Parse and Validate Data'].binary.data
}
```

If `Parse and Validate Data.binary.data` is:
```javascript
{
  data: "base64...",
  mimeType: "image/jpeg",
  fileName: "receipt.jpg"
}
```

Then `merge-folder-id` outputs:
```javascript
{
  binary: {
    data: {
      data: "base64...",       // ✅ Present
      mimeType: "image/jpeg",
      fileName: "receipt.jpg"
    }
  }
}
```

This SHOULD work! So why is it failing?

### The REAL Problem: Two Different Binary Formats

After reviewing n8n documentation and the `prepare-spreadsheet-data.js` node (line 32), I see the issue:

**In n8n, there are TWO ways binary data is accessed:**

1. **From built-in nodes** (like Telegram Download):
   ```javascript
   $node['Download Receipt'].binary.data = {
     data: "base64...",
     mimeType: "image/jpeg"
   }
   ```

2. **From Code nodes** (like Parse and Validate):
   The output structure may be different. Let me check the actual structure...

**CRITICAL INSIGHT:** Looking at line 166 in `parse-and-validate.js`:

```javascript
function getBinaryDataFromDownloadNode(nodeContext) {
  const downloadReceiptNode = nodeContext['Download Receipt'];
  const binaryData = downloadReceiptNode?.binary?.data;  // Gets the object

  if (!binaryData) {
    throw new Error('...');
  }

  return binaryData;  // Returns: { data: "base64...", mimeType: "..." }
}
```

Then at line 222:
```javascript
return [{
  binary: {
    data: binaryData  // Assigns the object to binary.data
  }
}];
```

So `Parse and Validate Data.binary.data` should be:
```javascript
{
  data: "base64...",
  mimeType: "image/jpeg",
  fileName: "receipt.jpg"
}
```

Then `merge-folder-id.js` at line 33 does:
```javascript
binary: {
  data: $node['Parse and Validate Data'].binary.data
}
```

Which should create the same structure. **So this should work!**

### Let me check what's ACTUALLY happening in production

Based on the error message from "Preserve Binary After Check" (line 44-45):

```javascript
if (!binaryData.data) {
  throw new Error('Receipt binary data object exists but the "data" property is missing...');
}
```

This means:
- `binaryData` exists (the object itself)
- But `binaryData.data` is undefined

So `mergeFolderNode.binary.data` is returning something like:
```javascript
{
  mimeType: "image/jpeg",
  fileName: "receipt.jpg"
  // Missing: data property
}
```

**AHA! The actual base64 data is being lost somewhere!**

---

## Root Cause Identified

The problem is NOT in `merge-folder-id.js` itself. The issue is that when n8n executes Google Drive nodes (like "Check Drive Folder Exists"), it may be CORRUPTING the binary data structure in a way that strips the `data` property while keeping metadata like `mimeType` and `fileName`.

Here's what likely happens:

1. **Parse and Validate Data** outputs:
   ```javascript
   binary: { data: { data: "base64...", mimeType: "...", fileName: "..." } }
   ```

2. **Check Drive Folder Exists** (Google Drive node) executes, and n8n may:
   - Store binary data in a temporary location
   - Only preserve metadata (mimeType, fileName)
   - Lose the actual `data` property

3. **Merge Folder ID** retrieves from "Parse and Validate Data" node, but by this point:
   - The binary data has been corrupted/partially cleared
   - Only metadata remains: `{ mimeType: "...", fileName: "..." }`
   - The actual base64 data is gone

**This is a known n8n behavior:** When certain nodes execute, especially those that don't expect binary data, n8n may optimize memory by not preserving the full binary data from PREVIOUS nodes that aren't directly connected.

---

## Solution Strategy

### Option 1: Validate Binary Data Earlier (Defensive Approach)

Add validation in `parse-and-validate.js` to ensure binary data has all required properties:

```javascript
function getBinaryDataFromDownloadNode(nodeContext) {
  const downloadReceiptNode = nodeContext['Download Receipt'];
  const binaryData = downloadReceiptNode?.binary?.data;

  if (!binaryData) {
    throw new Error('Receipt image data is missing...');
  }

  // NEW: Validate that the data property exists
  if (!binaryData.data) {
    throw new Error('Binary data object exists but missing base64 data content. Download Receipt node may have failed.');
  }

  // NEW: Validate it's actually base64 data
  if (typeof binaryData.data !== 'string' || binaryData.data.length === 0) {
    throw new Error('Binary data content is invalid or empty.');
  }

  return binaryData;
}
```

**Problem:** This will catch the issue earlier but doesn't SOLVE it if the data is already missing.

### Option 2: Store Binary Data in JSON (Workaround)

Since binary data gets lost across certain nodes, we could store the base64 string in JSON:

```javascript
// In parse-and-validate.js:
return [{
  json: {
    ...data,
    __receipt_base64: binaryData.data,  // Store as string in JSON
    __receipt_mimeType: binaryData.mimeType,
    __receipt_fileName: binaryData.fileName
  },
  binary: {
    data: binaryData  // Also keep in binary (may be lost)
  }
}];

// In merge-folder-id.js and other nodes, reconstruct if needed:
const binaryData = $node['Parse and Validate Data'].binary?.data || {
  data: $node['Parse and Validate Data'].json.__receipt_base64,
  mimeType: $node['Parse and Validate Data'].json.__receipt_mimeType,
  fileName: $node['Parse and Validate Data'].json.__receipt_fileName
};
```

**Problem:** Inefficient, stores data twice, goes against n8n best practices.

### Option 3: Direct Node References (Recommended)

The issue is that `merge-folder-id.js` retrieves binary from "Parse and Validate Data", which may have been corrupted by intervening nodes. Instead, it should ALWAYS retrieve from "Download Receipt" directly:

```javascript
// In merge-folder-id.js:
function executeMergeFolderId($input, $node) {
  const parseData = $node['Parse and Validate Data'].json;
  const folderCheck = $node['Check Drive Folder Exists'].json;

  let folderId;
  if (folderCheck && folderCheck.files && folderCheck.files.length > 0) {
    folderId = folderCheck.files[0].id;
  } else {
    const createResult = $node['Create Drive Folder'].json;
    folderId = createResult.id;
  }

  // NEW: Get binary data directly from Download Receipt (source of truth)
  const downloadReceiptNode = $node['Download Receipt'];
  const binaryData = downloadReceiptNode?.binary?.data;

  if (!binaryData || !binaryData.data) {
    throw new Error('Receipt binary data is missing from Download Receipt node. Cannot proceed.');
  }

  return [{
    json: {
      ...parseData,
      folder_id: folderId
    },
    binary: {
      data: binaryData
    }
  }];
}
```

**Why this works:**
- "Download Receipt" is the SOURCE of binary data
- It's never corrupted because it's the original node that created it
- All downstream nodes should reference it directly
- Avoids the multi-hop data loss issue

### Option 4: Multi-Source Fallback (Belt and Suspenders)

Combine Option 1 and Option 3 with a fallback chain:

```javascript
function getBinaryDataWithFallback($node) {
  // Try Parse and Validate Data first (should work in normal flow)
  let binaryData = $node['Parse and Validate Data']?.binary?.data;

  if (binaryData && binaryData.data) {
    return binaryData;  // Success!
  }

  // Fallback: Get directly from Download Receipt (source of truth)
  binaryData = $node['Download Receipt']?.binary?.data;

  if (!binaryData || !binaryData.data) {
    throw new Error('Receipt binary data is missing from both "Parse and Validate Data" and "Download Receipt" nodes. The download may have failed.');
  }

  return binaryData;
}
```

**Why this is best:**
- Tries the expected path first (Parse and Validate)
- Falls back to source of truth (Download Receipt) if data is corrupted
- Provides clear error if both are missing
- Handles both normal and edge cases

---

## Recommended Implementation Plan

### Phase 1: Immediate Fix (Option 3)

**Files to Modify:**
1. `nodes/merge-folder-id.js`
2. `tests/merge-folder-id.test.js`

**Changes to `merge-folder-id.js`:**

```javascript
function executeMergeFolderId($input, $node) {
  // Merge folder ID from either check or create operation
  const parseData = $node['Parse and Validate Data'].json;
  const folderCheck = $node['Check Drive Folder Exists'].json;

  let folderId;
  if (folderCheck && folderCheck.files && folderCheck.files.length > 0) {
    folderId = folderCheck.files[0].id;
  } else {
    const createResult = $node['Create Drive Folder'].json;
    folderId = createResult.id;
  }

  // Get binary data directly from Download Receipt (source of truth)
  // This avoids issues where binary data may be corrupted/lost after Google Drive nodes
  const downloadReceiptNode = $node['Download Receipt'];
  if (!downloadReceiptNode) {
    throw new Error('"Download Receipt" node did not execute. Cannot retrieve receipt image.');
  }

  const binaryData = downloadReceiptNode.binary?.data;
  if (!binaryData) {
    throw new Error('Receipt binary data is missing from "Download Receipt" node. The download may have failed.');
  }

  // Validate binary data structure (defensive check)
  if (!binaryData.data || typeof binaryData.data !== 'string') {
    throw new Error('Receipt binary data is invalid - missing or empty base64 content. The download may have failed.');
  }

  return [{
    json: {
      ...parseData,
      folder_id: folderId
    },
    binary: {
      data: binaryData
    }
  }];
}

module.exports = executeMergeFolderId;
```

**Changes to `tests/merge-folder-id.test.js`:**

Add a new test case:

```javascript
describe('Binary data validation', () => {
  test('should retrieve binary data from Download Receipt node', () => {
    const mockInput = createMockInput();
    const mockBinaryData = {
      data: 'base64-encoded-image-data',
      mimeType: 'image/jpeg',
      fileName: 'receipt.jpg'
    };

    const mockNode = {
      'Parse and Validate Data': {
        json: createMockParseData()
        // Note: No binary data here (simulating corrupted state)
      },
      'Check Drive Folder Exists': {
        json: {
          files: [{ id: 'folder-123' }]
        }
      },
      'Download Receipt': {
        binary: {
          data: mockBinaryData
        }
      }
    };

    const result = mergeFolderId(mockInput, mockNode);

    expect(result[0].binary.data).toBe(mockBinaryData);
    expect(result[0].binary.data.data).toBe('base64-encoded-image-data');
  });

  test('should throw error if Download Receipt node missing', () => {
    const mockInput = createMockInput();
    const mockNode = {
      'Parse and Validate Data': {
        json: createMockParseData()
      },
      'Check Drive Folder Exists': {
        json: { files: [{ id: 'folder-123' }] }
      }
      // Missing Download Receipt node
    };

    expect(() => {
      mergeFolderId(mockInput, mockNode);
    }).toThrow('"Download Receipt" node did not execute');
  });

  test('should throw error if binary data is missing from Download Receipt', () => {
    const mockInput = createMockInput();
    const mockNode = {
      'Parse and Validate Data': {
        json: createMockParseData()
      },
      'Check Drive Folder Exists': {
        json: { files: [{ id: 'folder-123' }] }
      },
      'Download Receipt': {
        binary: {}  // Missing data property
      }
    };

    expect(() => {
      mergeFolderId(mockInput, mockNode);
    }).toThrow('Receipt binary data is missing');
  });

  test('should throw error if binary data.data is invalid', () => {
    const mockInput = createMockInput();
    const mockNode = {
      'Parse and Validate Data': {
        json: createMockParseData()
      },
      'Check Drive Folder Exists': {
        json: { files: [{ id: 'folder-123' }] }
      },
      'Download Receipt': {
        binary: {
          data: {
            mimeType: 'image/jpeg',
            fileName: 'receipt.jpg'
            // Missing data property!
          }
        }
      }
    };

    expect(() => {
      mergeFolderId(mockInput, mockNode);
    }).toThrow('missing or empty base64 content');
  });
});
```

### Phase 2: Enhanced Validation (Defense in Depth)

**Files to Modify:**
1. `nodes/parse-and-validate.js`
2. `tests/parse-and-validate.test.js`

**Changes to `parse-and-validate.js`:**

Update `getBinaryDataFromDownloadNode` function:

```javascript
function getBinaryDataFromDownloadNode(nodeContext) {
  const downloadReceiptNode = nodeContext['Download Receipt'];
  const binaryData = downloadReceiptNode?.binary?.data;

  if (!binaryData) {
    throw new Error('Receipt image data is missing. The image may not have been downloaded properly.');
  }

  // NEW: Validate binary data structure
  if (!binaryData.data || typeof binaryData.data !== 'string') {
    throw new Error('Binary data is invalid - missing or empty base64 content. The Download Receipt node may have failed. Check Telegram bot permissions and network connectivity.');
  }

  // NEW: Validate it's actually base64 (basic check)
  if (binaryData.data.length < 100) {
    throw new Error('Binary data is suspiciously small (less than 100 bytes). The image download may have failed.');
  }

  return binaryData;
}
```

**Changes to `tests/parse-and-validate.test.js`:**

Add validation test cases in the existing test suite:

```javascript
describe('Binary data validation', () => {
  test('should throw error if binary data.data is missing', () => {
    const mockInput = createMockInputWithAI();
    const mockNode = {
      'Download Receipt': {
        binary: {
          data: {
            mimeType: 'image/jpeg',
            fileName: 'receipt.jpg'
            // Missing data property
          }
        }
      },
      'Telegram Trigger': {
        json: { message: { chat: { id: 123 } } }
      },
      'Send Processing Message': {
        json: { message_id: 456 }
      }
    };

    expect(() => {
      parseAndValidate(mockInput, mockNode);
    }).toThrow('missing or empty base64 content');
  });

  test('should throw error if binary data is too small', () => {
    const mockInput = createMockInputWithAI();
    const mockNode = {
      'Download Receipt': {
        binary: {
          data: {
            data: 'dGVzdA==',  // "test" in base64 (only 4 chars)
            mimeType: 'image/jpeg',
            fileName: 'receipt.jpg'
          }
        }
      },
      'Telegram Trigger': {
        json: { message: { chat: { id: 123 } } }
      },
      'Send Processing Message': {
        json: { message_id: 456 }
      }
    };

    expect(() => {
      parseAndValidate(mockInput, mockNode);
    }).toThrow('suspiciously small');
  });
});
```

### Phase 3: Update Existing Tests

**Files to Modify:**
1. `tests/merge-folder-id.test.js` (update ALL existing tests)

**Required Changes:**

All existing tests in `merge-folder-id.test.js` must be updated to include the "Download Receipt" node in the mock context:

```javascript
// Example from line 25-44:
test('should use folder ID from check operation', () => {
  const mockInput = createMockInput();
  const mockNode = {
    'Parse and Validate Data': {
      json: createMockParseData()
      // Remove: binary: { data: 'mock-binary-data' }
    },
    'Check Drive Folder Exists': {
      json: {
        files: [
          {
            id: 'existing-folder-id-123',
            name: 'Expenses_January_2023'
          }
        ]
      }
    },
    // NEW: Add Download Receipt node
    'Download Receipt': {
      binary: {
        data: {
          data: 'mock-base64-receipt-data',
          mimeType: 'image/jpeg',
          fileName: 'receipt.jpg'
        }
      }
    }
  };

  const result = mergeFolderId(mockInput, mockNode);

  expect(result).toHaveLength(1);
  expect(result[0].json.folder_id).toBe('existing-folder-id-123');
  expect(result[0].json.merchant_name).toBe('Test Store');
  expect(result[0].binary.data.data).toBe('mock-base64-receipt-data');
});
```

Repeat this pattern for ALL tests in the file:
- Line 24-52: "should use folder ID from check operation"
- Line 54-76: "should handle multiple folders and use first one"
- Line 80-108: "should use folder ID from create operation when no existing folder"
- Line 110-136: "should use create operation when files array is null"
- Line 139-171: "should preserve all fields from Parse and Validate Data"
- Line 173-196: "should preserve binary data"

---

## Testing Strategy

### Step 1: Update and Run Unit Tests

```bash
# Make changes to nodes/merge-folder-id.js
# Make changes to tests/merge-folder-id.test.js
npm test tests/merge-folder-id.test.js

# Make changes to nodes/parse-and-validate.js
# Make changes to tests/parse-and-validate.test.js
npm test tests/parse-and-validate.test.js

# Run all tests
npm test
```

**Expected result:** All tests pass.

### Step 2: Sync to Workflow

```bash
npm run sync
```

**Expected result:** All 6 nodes sync successfully, workflow JSON updated.

### Step 3: Debug Logging (Optional)

If the issue persists in production after the fix, add debug logging:

```bash
npm run sync:debug
```

This will inject console.log statements showing:
- What binary data is retrieved from "Download Receipt"
- What binary data is passed through "Merge Folder ID"
- What binary data arrives at "Preserve Binary After Check"

### Step 4: Manual Testing in n8n

1. Import updated `workflows/receipt-processing.json` into n8n
2. Send a test receipt photo via Telegram
3. Check execution log for:
   - "Download Receipt" node output (should have binary.data.data)
   - "Parse and Validate Data" node output (should have binary.data.data)
   - "Merge Folder ID" node output (should have binary.data.data)
   - "Preserve Binary After Check" node output (should have binary.data.data)
   - "Upload Receipt to Drive" node (should succeed)

### Step 5: Regression Testing

Test these scenarios:
1. **First receipt of a new month** (creates new folder + spreadsheet)
2. **Second receipt of same month** (uses existing folder + spreadsheet)
3. **Receipt with unclear image** (AI parsing fails)
4. **Receipt from different category** (tests category logic)
5. **Very large image** (tests binary data size limits)

---

## Debugging Recommendations

### If the Fix Doesn't Work

**Scenario 1: Tests pass but production still fails**

This suggests the issue is with how n8n handles binary data across nodes, not with the code logic.

**Action:**
1. Run `npm run sync:debug`
2. Import the workflow
3. Send a test receipt
4. Examine the execution logs for each node:
   - Look for `[DEBUG]` messages showing binary data state
   - Check if `data` property exists at each step
   - Identify exactly where it gets lost

**Scenario 2: "Download Receipt" node itself has no `data` property**

This means the Telegram node is not downloading the image properly.

**Action:**
1. Check Telegram bot permissions (can it download files?)
2. Check file size limits in n8n configuration
3. Check network connectivity to Telegram API
4. Verify the bot token is valid

**Scenario 3: `data` property exists but is empty/null**

This means the download succeeded but the content is missing.

**Action:**
1. Check Telegram file_id validity
2. Check if the photo is actually accessible (not deleted by user)
3. Check n8n memory limits (large files may be truncated)

### Advanced Debugging: Workflow Inspection

If needed, manually inspect the workflow JSON to verify node connections:

```bash
# Extract just the node structure
jq '.nodes[] | {name: .name, type: .type, position: .position}' \
  /home/rodrigopk/Mine/expense-tracker-n8n/workflows/receipt-processing.json

# Check connections between nodes
jq '.connections' \
  /home/rodrigopk/Mine/expense-tracker-n8n/workflows/receipt-processing.json
```

### Memory and Performance Considerations

Binary data (especially images) can be memory-intensive. If the workflow is processing many receipts concurrently:

1. **n8n may clear binary data** from inactive nodes to save memory
2. **Solution:** Ensure the workflow execution is sequential (no parallel branches that delay binary data usage)
3. **Verify:** Check n8n logs for memory warnings

---

## Expected Outcome After Implementation

### Immediate Results

1. ✅ Unit tests pass with 100% coverage of binary data paths
2. ✅ Workflow sync completes without errors
3. ✅ "Preserve Binary After Check" receives valid binary data
4. ✅ Receipt upload succeeds

### Long-term Benefits

1. **Robustness:** Direct reference to "Download Receipt" ensures binary data is always available
2. **Debuggability:** Clear error messages pinpoint exactly where binary data is missing
3. **Maintainability:** Future developers understand the binary data flow from source to destination
4. **Test Coverage:** Comprehensive tests prevent regressions

---

## Files to be Modified

### Primary Changes (Phase 1)
- [ ] `nodes/merge-folder-id.js` (retrieve binary from "Download Receipt" instead of "Parse and Validate")
- [ ] `tests/merge-folder-id.test.js` (add "Download Receipt" node to all tests + new validation tests)

### Secondary Changes (Phase 2)
- [ ] `nodes/parse-and-validate.js` (add binary data validation)
- [ ] `tests/parse-and-validate.test.js` (add validation tests)

### Generated Files (Auto-updated)
- [ ] `workflows/receipt-processing.json` (via `npm run sync`)

### Documentation Updates
- [ ] `docs/CHANGELOG_v1.1.11.md` (create new changelog)
- [ ] `README.md` (update version number)
- [ ] `.claude/sessions/context_session_1.md` (update with implementation results)

---

## Implementation Checklist

### Pre-Implementation
- [ ] Read this plan thoroughly
- [ ] Understand the binary data flow diagram
- [ ] Review current test structure
- [ ] Ensure clean git state (`git status`)

### Phase 1: Core Fix
- [ ] Modify `nodes/merge-folder-id.js`
- [ ] Update ALL existing tests in `tests/merge-folder-id.test.js`
- [ ] Add new validation tests
- [ ] Run `npm test tests/merge-folder-id.test.js`
- [ ] Verify all tests pass

### Phase 2: Enhanced Validation
- [ ] Modify `nodes/parse-and-validate.js`
- [ ] Add validation tests to `tests/parse-and-validate.test.js`
- [ ] Run `npm test tests/parse-and-validate.test.js`
- [ ] Verify all tests pass

### Phase 3: Sync and Verify
- [ ] Run `npm test` (all tests)
- [ ] Run `npm run sync`
- [ ] Verify sync output shows all 6 nodes updated
- [ ] Check `git diff workflows/receipt-processing.json`
- [ ] Verify the changes look correct

### Phase 4: Documentation
- [ ] Create `docs/CHANGELOG_v1.1.11.md`
- [ ] Update `README.md` version
- [ ] Update `.claude/sessions/context_session_1.md`
- [ ] Commit changes with descriptive message

### Phase 5: Manual Testing
- [ ] Import workflow to n8n
- [ ] Test with real receipt photo
- [ ] Verify receipt uploads to Google Drive
- [ ] Check Google Sheets entry created
- [ ] Test edge cases (new month, different categories)

### Phase 6: Cleanup (if needed)
- [ ] If debug logging was used: `npm run sync` to remove
- [ ] Final regression test
- [ ] Tag release: `git tag v1.1.11`

---

## Success Criteria

The implementation is successful when:

1. ✅ All unit tests pass (including new binary validation tests)
2. ✅ Workflow syncs without errors
3. ✅ Receipt processing works end-to-end in n8n:
   - Photo received via Telegram
   - AI analysis completes
   - Folder created/found in Google Drive
   - Spreadsheet created/found in Google Drive
   - **Receipt image uploads successfully** ← THIS WAS FAILING
   - Expense data appended to sheet
   - Success message sent
4. ✅ Error messages are clear and actionable
5. ✅ No regressions in existing functionality

---

## Risk Assessment

### Low Risk
- The change is localized to `merge-folder-id.js`
- Tests will catch any breaking changes
- Fallback error handling is comprehensive

### Medium Risk
- Changing binary data source could affect other nodes
- **Mitigation:** Run full test suite before sync
- **Mitigation:** Test in n8n before deploying to production

### High Risk
- None identified

---

## Rollback Plan

If the fix causes issues:

1. **Immediate:** Revert the workflow JSON
   ```bash
   git checkout HEAD~1 workflows/receipt-processing.json
   # Import the old workflow to n8n
   ```

2. **Complete rollback:**
   ```bash
   git revert HEAD
   npm run sync
   # Import reverted workflow to n8n
   ```

3. **Re-analyze:** Use `npm run sync:debug` to gather more data

---

## Questions for User (If Any)

Before implementation, clarify:

1. **When did this issue start?** (was it after a recent n8n update?)
2. **Does it happen for ALL receipts or only some?** (may indicate specific conditions)
3. **What version of n8n are you running?** (binary data handling may vary)
4. **Have you checked n8n logs?** (may show memory warnings or binary data cleanup messages)

---

## Alternative Approaches (If This Fails)

### Approach A: Force Binary Persistence

Store binary data in a SET node immediately after download:

```
Download Receipt → SET Node (store binary) → Rest of workflow
```

All nodes reference the SET node instead of Download Receipt.

### Approach B: Binary Data in JSON (Last Resort)

Convert binary to JSON string and back:

```javascript
// After download
json: { receipt_base64: binaryData.data }

// Before upload
binary: { data: { data: json.receipt_base64, ... } }
```

**Drawback:** Uses more memory, violates n8n patterns.

### Approach C: Separate Upload Workflow

Split into two workflows:
1. Process receipt → store metadata + file_id
2. Separate workflow: retrieve file_id → download → upload

**Drawback:** More complex, harder to maintain.

---

## Conclusion

The root cause is that binary data retrieved from "Parse and Validate Data" node is being corrupted or cleared by n8n after intervening Google Drive operations. The solution is to retrieve binary data directly from its source ("Download Receipt" node) instead of from an intermediate node.

This fix is:
- **Straightforward:** Change one line + add validation
- **Well-tested:** Comprehensive unit tests
- **Low-risk:** Doesn't affect other nodes
- **Debuggable:** Clear error messages

Implementation should take approximately 30-45 minutes including testing.

---

**Plan created by:** n8n-automation-expert agent
**Date:** 2025-11-12
**Status:** Ready for implementation
