# Binary Data Flow Diagram

## Current (BROKEN) Flow

```
┌─────────────────────┐
│  Download Receipt   │  Binary: ✅ { data: "base64...", mimeType: "...", fileName: "..." }
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Parse and Validate  │  Binary: ✅ { data: "base64...", mimeType: "...", fileName: "..." }
│      Data           │  (Retrieves from Download Receipt)
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Check Drive Folder  │  No binary output (Google Drive node)
│      Exists         │
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│  Merge Folder ID    │  Binary: ❌ { mimeType: "...", fileName: "..." }
│                     │  (Retrieves from Parse and Validate - CORRUPTED!)
│                     │  ⚠️ MISSING: data property with base64 content
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Check Spreadsheet   │  No binary output (Google Drive node)
│      Exists         │
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Preserve Binary     │  ERROR: "data property is missing or undefined"
│   After Check       │  (Expects binaryData.data but gets undefined)
└─────────────────────┘
```

## Fixed Flow

```
┌─────────────────────┐
│  Download Receipt   │  Binary: ✅ { data: "base64...", mimeType: "...", fileName: "..." }
└──────────┬──────────┘          ↑
           │                      │
           ↓                      │ Direct reference
┌─────────────────────┐          │ (bypasses corrupted nodes)
│ Parse and Validate  │          │
│      Data           │          │
└──────────┬──────────┘          │
           │                      │
           ↓                      │
┌─────────────────────┐          │
│ Check Drive Folder  │          │
│      Exists         │          │
└──────────┬──────────┘          │
           │                      │
           ↓                      │
┌─────────────────────┐          │
│  Merge Folder ID    │  Binary: ✅ { data: "base64...", mimeType: "...", fileName: "..." }
│                     │──────────┘ (Retrieves directly from Download Receipt)
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Check Spreadsheet   │  No binary output (Google Drive node)
│      Exists         │
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Preserve Binary     │  Binary: ✅ { data: "base64...", mimeType: "...", fileName: "..." }
│   After Check       │  SUCCESS: All properties present
└──────────┬──────────┘
           │
           ↓
┌─────────────────────┐
│ Upload Receipt to   │  SUCCESS: Image uploaded to Google Drive
│   Google Drive      │
└─────────────────────┘
```

## Why n8n Corrupts Binary Data

### Memory Optimization Behavior

When n8n executes a workflow:

1. **Execution Path Tracking**
   - n8n tracks which nodes are "active" in the current execution path
   - Nodes not in the direct path may have their data optimized/cleared

2. **Binary Data Memory Management**
   - Binary data (images, files) can be large (MB+)
   - To save memory, n8n may clear binary data from nodes that are "done"
   - Metadata (mimeType, fileName) is kept, but content (`data` property) is cleared

3. **What Gets Cleared**
   ```javascript
   // Before memory optimization:
   node.binary.data = {
     data: "iVBORw0KGgoAAAANSUhEUgAA...",  // 2MB base64 string
     mimeType: "image/jpeg",
     fileName: "receipt.jpg"
   }

   // After memory optimization:
   node.binary.data = {
     // data: cleared to save memory
     mimeType: "image/jpeg",  // Metadata kept
     fileName: "receipt.jpg"
   }
   ```

4. **Source Nodes Are Protected**
   - Nodes that CREATED the binary data are never cleared
   - This is why "Download Receipt" always has the full data

### Specific to This Workflow

```
Download Receipt (SOURCE - protected)
  ↓
Parse and Validate (COPY - may be cleared)
  ↓
[Google Drive nodes - trigger memory optimization]
  ↓
Merge Folder ID (retrieves from COPY - gets corrupted data)
```

**Solution:** Skip the COPY, go straight to SOURCE:

```
Download Receipt (SOURCE - protected)
  ↓                             ↑
Parse and Validate              │
  ↓                             │
[Google Drive nodes]            │
  ↓                             │
Merge Folder ID ────────────────┘ (retrieves from SOURCE - always valid)
```

## Binary Data Structure (n8n Format)

### Complete Structure

```javascript
{
  json: {
    // JSON data (merchant, amount, etc.)
  },
  binary: {
    data: {                           // ← "data" is a KEY, not the content!
      data: "iVBORw0KGgoAAAANS...",   // ← THIS is the actual base64 content
      mimeType: "image/jpeg",
      fileName: "receipt.jpg",
      fileExtension: "jpg",
      fileSize: 2457832               // Optional
    }
  }
}
```

### What Each Level Means

```javascript
item                    // The n8n item object
  .json                 // JSON data
  .binary               // Binary data container
    .data               // Named binary data (could also be .file, .image, etc.)
      .data             // ← The actual base64 string
      .mimeType         // ← Content type
      .fileName         // ← File name
```

### Common Confusion

❌ **Wrong assumption:**
```javascript
const binary = node.binary.data;
// binary is the base64 string
```

✅ **Correct:**
```javascript
const binaryObject = node.binary.data;
// binaryObject = { data: "base64...", mimeType: "...", ... }

const base64String = binaryObject.data;
// NOW you have the actual content
```

### Validation Pattern

```javascript
// Level 1: Check binary container exists
if (!node.binary) {
  throw new Error('No binary data');
}

// Level 2: Check named binary property exists
if (!node.binary.data) {
  throw new Error('No binary.data property');
}

// Level 3: Check the actual content exists
if (!node.binary.data.data) {
  throw new Error('No binary.data.data (content missing)');
}

// Level 4: Validate it's a string (base64)
if (typeof node.binary.data.data !== 'string') {
  throw new Error('Binary content is not a string');
}

// Level 5: Validate it's not empty
if (node.binary.data.data.length === 0) {
  throw new Error('Binary content is empty');
}
```

## Code Comparison

### Before Fix: `merge-folder-id.js`

```javascript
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

  return [{
    json: {
      ...parseData,
      folder_id: folderId
    },
    binary: {
      data: $node['Parse and Validate Data'].binary.data  // ❌ May be corrupted
    }
  }];
}
```

### After Fix: `merge-folder-id.js`

```javascript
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
  if (!downloadReceiptNode) {
    throw new Error('"Download Receipt" node did not execute. Cannot retrieve receipt image.');
  }

  const binaryData = downloadReceiptNode.binary?.data;
  if (!binaryData || !binaryData.data) {
    throw new Error('Receipt binary data is missing or invalid from "Download Receipt" node.');
  }

  return [{
    json: {
      ...parseData,
      folder_id: folderId
    },
    binary: {
      data: binaryData  // ✅ Always valid (from source)
    }
  }];
}
```

### Key Differences

| Aspect | Before (Broken) | After (Fixed) |
|--------|----------------|---------------|
| **Data source** | "Parse and Validate Data" | "Download Receipt" |
| **Node reference** | Intermediate node | Source node |
| **Risk of corruption** | High (cleared by n8n) | None (protected) |
| **Validation** | None | Checks existence + structure |
| **Error handling** | No checks | Clear error messages |

## Test Structure Comparison

### Before Fix: Test Mock

```javascript
const mockNode = {
  'Parse and Validate Data': {
    json: createMockParseData(),
    binary: {
      data: 'mock-binary-data'  // ❌ Simple string (unrealistic)
    }
  },
  'Check Drive Folder Exists': {
    json: { files: [{ id: 'folder-123' }] }
  }
  // Missing: Download Receipt node
};
```

### After Fix: Test Mock

```javascript
const mockNode = {
  'Parse and Validate Data': {
    json: createMockParseData()
    // No binary data (more realistic after corruption)
  },
  'Check Drive Folder Exists': {
    json: { files: [{ id: 'folder-123' }] }
  },
  'Download Receipt': {  // ✅ Added
    binary: {
      data: {  // ✅ Proper structure
        data: 'mock-base64-receipt-data',
        mimeType: 'image/jpeg',
        fileName: 'receipt.jpg'
      }
    }
  }
};
```

## Execution Trace Example

### What Happens in Production (Before Fix)

```
1. Download Receipt executes
   Output: { binary: { data: { data: "base64...", mimeType: "image/jpeg" } } }
   ✅ Binary data complete

2. Parse and Validate executes
   Retrieves: $node['Download Receipt'].binary.data
   Output: { binary: { data: { data: "base64...", mimeType: "image/jpeg" } } }
   ✅ Binary data complete

3. Check Drive Folder executes (Google Drive node)
   Output: { json: { files: [...] } }
   Side effect: n8n may clear binary data from "Parse and Validate" to save memory
   ⚠️ Memory optimization triggered

4. Merge Folder ID executes
   Retrieves: $node['Parse and Validate Data'].binary.data
   Gets: { mimeType: "image/jpeg", fileName: "receipt.jpg" }  // data property MISSING!
   Output: { binary: { data: { mimeType: "...", fileName: "..." } } }
   ❌ Binary data CORRUPTED (no content)

5. Preserve Binary After Check executes
   Retrieves: $node['Merge Folder ID'].binary.data
   Gets: { mimeType: "image/jpeg", fileName: "receipt.jpg" }
   Checks: binaryData.data
   Result: undefined
   ❌ ERROR: "data property is missing or undefined"
```

### What Happens in Production (After Fix)

```
1. Download Receipt executes
   Output: { binary: { data: { data: "base64...", mimeType: "image/jpeg" } } }
   ✅ Binary data complete

2. Parse and Validate executes
   Retrieves: $node['Download Receipt'].binary.data
   Output: { binary: { data: { data: "base64...", mimeType: "image/jpeg" } } }
   ✅ Binary data complete

3. Check Drive Folder executes (Google Drive node)
   Output: { json: { files: [...] } }
   Side effect: n8n may clear binary data from "Parse and Validate"
   ⚠️ Memory optimization triggered (doesn't matter now!)

4. Merge Folder ID executes
   Retrieves: $node['Download Receipt'].binary.data  ← Changed to source!
   Gets: { data: "base64...", mimeType: "image/jpeg", fileName: "receipt.jpg" }
   Output: { binary: { data: { data: "base64...", mimeType: "...", fileName: "..." } } }
   ✅ Binary data COMPLETE (from source)

5. Preserve Binary After Check executes
   Retrieves: $node['Merge Folder ID'].binary.data
   Gets: { data: "base64...", mimeType: "image/jpeg", fileName: "receipt.jpg" }
   Checks: binaryData.data
   Result: "base64..."
   ✅ SUCCESS: Binary data valid

6. Upload Receipt to Google Drive executes
   ✅ SUCCESS: Image uploaded
```

## Summary

**Problem:** Binary data corrupted by n8n memory optimization after Google Drive nodes
**Solution:** Retrieve binary data from SOURCE node ("Download Receipt") instead of intermediate nodes
**Result:** Binary data always complete and valid

---

**Visual Guide Created:** 2025-11-12
**For Issue:** Binary data `data` property missing (v1.1.11 fix)
