/**
 * Merge Folder ID Node
 * ID: merge-folder-id
 *
 * Merges folder ID from either the folder check or folder creation operation.
 * This node handles two paths: when a folder already exists (from check) or
 * when a new folder was just created.
 *
 * IMPORTANT: Binary data is retrieved from "Download Receipt" (the source) instead
 * of "Parse and Validate Data" to avoid corruption that can occur after Google
 * Drive nodes execute. n8n may clear binary data from intermediate nodes to save
 * memory, but source nodes are always protected.
 */

// ============================================================================
// MAIN EXECUTION CODE
// ============================================================================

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

// Export for testing
module.exports = executeMergeFolderId;
