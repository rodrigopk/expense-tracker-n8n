# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

An automated expense tracking system built with n8n workflows that:
- Processes receipt photos via Telegram using GPT-4 Vision
- Automatically organizes receipts by month in Google Drive
- Maintains expense records in Google Sheets with auto-generated summaries
- Sends weekly email summaries via Gmail

**Current Version**: 0.0.11

## ⚠️ CRITICAL WORKFLOW REQUIREMENTS

**BEFORE doing ANY work, check if your task requires a sub agent. If it does, you MUST use the sub agent FIRST.**

### When to Use Sub Agents (MANDATORY)

| Task Type | Required Sub Agent | What They Do |
|-----------|-------------------|--------------|
| **Modifying n8n workflow or custom nodes** | `n8n-automation-expert` | Creates detailed implementation plan for workflow changes |
| **Creating/updating documentation** | `code-scribe` | Creates documentation plan and structure |

### Sub Agent Workflow (Follow This Exactly)

1. **Identify** if your task requires a sub agent (see table above)
2. **Launch** the appropriate sub agent with the session context file
3. **Wait** for the sub agent to create a plan and output the plan path
4. **Read** the plan they created thoroughly
5. **Implement** based on their plan (do not deviate without good reason)
6. **Update** the session context file with implementation results

**Examples:**
- Fixing a bug in `preserve-binary-after-check.js` → Use `n8n-automation-expert` ✅
- Adding a new feature to the workflow → Use `n8n-automation-expert` ✅
- Creating a changelog file → Use `code-scribe` ✅
- Updating README.md → Use `code-scribe` ✅
- Just reading code to understand it → No sub agent needed ✅
- Running tests → No sub agent needed ✅

**Remember:** Sub agents create plans. You implement the plans. Never skip this step for the tasks listed above.

## Key Architecture Concepts

### Custom Code Node Development Pattern

This project uses a **unique bidirectional sync architecture** between standalone JavaScript files and n8n workflow JSON. This is critical to understand:

1. **Source of Truth**: Custom code nodes live in `nodes/*.js` files, NOT in the workflow JSON
2. **Sync Workflow**: Edit JS files → Run tests → Sync to workflow → Import to n8n
3. **Never edit code directly in n8n** - changes will be lost on next sync
4. **Always run tests before syncing**: The sync script enforces this

**Node Mappings** (defined in `scripts/sync-nodes.js`):
- `parse-and-validate.js` → Node ID: `parse-and-validate`
- `merge-folder-id.js` → Node ID: `merge-folder-id`
- `preserve-binary-after-check.js` → Node ID: `preserve-binary-after-check`
- `prepare-spreadsheet-data.js` → Node ID: `prepare-spreadsheet-data`
- `merge-spreadsheet-id.js` → Node ID: `merge-spreadsheet-id`
- `format-error.js` → Node ID: `format-error`

### Binary Data Flow Management

The most complex aspect of this workflow is **preserving binary data (receipt images) across Google Drive nodes**:

**Critical Issue**: Google Drive nodes (search/check operations) do NOT pass through binary data from previous nodes. They only output their own response data.

**Solution Pattern**: After any Google Drive check operation, use a custom Code node to:
1. Retrieve the check results from current input
2. Retrieve binary data from a previous node that has it (usually via `$node['NodeName'].binary.data`)
3. Merge both into the output

**Nodes that implement this pattern**:
- `Preserve Binary After Check` (after "Check Spreadsheet Exists") - See `nodes/preserve-binary-after-check.js` for implementation
- `Merge Spreadsheet ID` (after spreadsheet check/create paths converge) - See `nodes/merge-spreadsheet-id.js` for 4-level fallback pattern

**When creating new spreadsheets**:
- `Prepare Spreadsheet Data` creates CSV binary data for upload - See `nodes/prepare-spreadsheet-data.js`
- It stores receipt in `binary.receipt` (not `binary.data`, which has the CSV)
- `Merge Spreadsheet ID` retrieves from `binary.receipt` with 4-level fallback

**Related Documentation:**
- See `nodes/README.md` for detailed node-specific binary data patterns
- See `nodes/merge-folder-id.js` for binary retrieval from source nodes
- See tests in `tests/` directory for binary data validation examples

### Error Handling Architecture

The workflow uses a **centralized error handler** (`Format Error Message` node) that:
- Catches errors from ALL workflow nodes via error connections
- Sends a single generic message to users (no internal details)
- Logs detailed error info to console for debugging
- Handles 3-tier chat_id fallback to ensure notifications work
- Always attempts to delete "Processing..." message if it exists

**Never create duplicate error messages** - the centralized handler ensures users get exactly 1 error notification.

## Common Development Tasks

### ⚠️ The Core Development Workflow (MOST IMPORTANT)

**This is the PRIMARY workflow you must follow for any custom node changes:**

```
Edit nodes/*.js → Update tests/*.js → npm test → npm run sync → Import to n8n → Test
```

**Why this workflow exists:**
- Source of truth is in `nodes/*.js`, NOT in n8n web interface
- Tests enforce code quality (sync won't run if tests fail)
- Sync script auto-generates workflow JSON from JS files
- Changes made directly in n8n will be lost on next sync

**Critical:** This TDD approach is enforced by the sync script and prevents broken code from reaching n8n.

### Running Tests

```bash
npm test                # Run all tests
npm test:watch          # Run tests in watch mode (during development)
npm test:coverage       # Generate coverage report
```

**Test Structure**: Each node in `nodes/` has a corresponding test file in `tests/`. Tests use Jest with mock `$input` and `$node` contexts.

### Syncing Code to Workflow

```bash
npm run sync:check      # See which nodes need syncing (no changes)
npm run sync            # Run tests + sync code to workflow JSON
npm run sync:debug      # Sync with debug logging injected
```

**What happens during sync**:
1. Tests run first (sync aborts if tests fail) ⚠️ **MANDATORY**
2. Code extracted from `nodes/*.js` files
3. Workflow JSON updated with new code
4. Must import updated JSON to n8n manually

⚠️ **CRITICAL**: The sync script ENFORCES test-passing. If tests fail, sync is aborted. This TDD approach ensures quality and prevents broken code from reaching n8n.

### Debug Logging for Production Issues

When troubleshooting production failures:

```bash
npm run sync:debug      # Inject console.log statements throughout code
```

This adds timestamped `[DEBUG]` logs that appear in n8n execution output. Shows:
- Variable values at key steps (aiResponse, expenseData, folderId, etc.)
- Execution flow (try blocks, errors, returns)
- Error context (state before failures)

**After debugging**: Run `npm run sync` to remove debug logs from production.

### Making Changes to Custom Nodes

1. Edit the JavaScript file in `nodes/`
2. Update corresponding test in `tests/`
3. Run `npm test` to verify
4. Run `npm run sync` to update workflow
5. Import `workflows/receipt-processing.json` into n8n
6. Test in n8n with a real receipt photo

**Never skip tests** - the sync script enforces test-passing before syncing.

## n8n Workflow Structure

### Receipt Processing Flow (Main Workflow)

```
Telegram → Photo Check → Processing Msg → Download Receipt
→ AI Analysis → Parse & Validate → Check Drive Folder
→ [Create Folder if needed] → Merge Folder ID
→ Check Spreadsheet → Preserve Binary After Check
→ [Create Spreadsheet if needed] → Merge Spreadsheet ID
→ Upload Receipt → Append to Sheets → Headers → Summary
→ Delete Processing Msg → Success Message
```

**Error Flow**: Any node error → Format Error → Delete Processing Msg → Send Error

**Month-Based Organization**:
- Folders: `Expenses_January_2025`
- Sheets: `Expenses - January 2025`
- Auto-created when first receipt of the month is processed

### Weekly Summary Flow

```
Schedule (Mon 9am) → Calculate Date Range
→ Read Sheet(s) → Filter Last 7 Days → Calculate Summaries
→ Format HTML Email → Send via Gmail
```

## Important Code Patterns

### OpenAI Response Parsing

The AI node can return responses in multiple formats depending on n8n node version:
- Nested array: `item.json[0].content[0].text`
- Direct object: `item.json.content[0].text`
- Text property: `item.json.text`

The `Parse and Validate Data` node handles all variations with fallback logic.

### Binary Data Retrieval

Pattern used throughout:

```javascript
const binaryData = $node['NodeName'].binary.data;

if (!binaryData || !binaryData.data) {
  throw new Error('Binary data missing or invalid');
}
```

Always validate both the object exists AND has a `data` property (n8n binary format).

### Multi-Level Fallback Pattern

Used when data could come from different workflow paths:

```javascript
// Try current item first
if (currentItem.binary && currentItem.binary.data) {
  return currentItem.binary.data;
}

// Fallback to specific node
const fallbackNode = $node['FallbackNodeName'];
if (fallbackNode && fallbackNode.binary && fallbackNode.binary.data) {
  return fallbackNode.binary.data;
}

throw new Error('Data not found in any expected location');
```

## OpenAI Configuration

The workflow supports both:
- Legacy OpenAI node: Operation `analyzeImage`
- Langchain-based OpenAI node (recommended): Resource `image`, Operation `analyze`

**Model**: Uses GPT-4 Vision (gpt-4o or gpt-4-vision-preview)
**Input Type**: Base64 binary data
**Cost**: ~$0.01-0.02 per receipt

## Google Sheets Structure

**Main Data**: Rows 1-100 (headers in row 1)
**Summary Section**: Rows 102-115

Summary uses SUMIF formulas by category:
```
=SUMIF(C:C,"Groceries",F:F)
=SUMIF(C:C,"Clothing",F:F)
...
```

Total formula: `=SUM(B104:B111)` (sums all category totals)

## Common Pitfalls

1. **Never edit workflow code in n8n directly** - changes will be overwritten on next sync
2. **Always validate binary data exists before upload** - Google Drive nodes lose binary data
3. **Use continueOnFail on delete operations** - processing message might not exist
4. **Error handlers must extract chat_id with fallbacks** - might not be in current item
5. **Test changes with real receipts in n8n** - unit tests only validate logic, not n8n integration
6. **Check that Google Drive nodes use correct query syntax** - template literals in query strings cause "Invalid Value" errors
7. **Binary data from Prepare Spreadsheet Data is in binary.receipt** - not binary.data (which has CSV)

## Credential Requirements

The workflow requires n8n credentials:
- Telegram Bot API (bot token)
- OpenAI API (API key with GPT-4 Vision access)
- Google Sheets OAuth2 (OAuth2 client)
- Google Drive OAuth2 (same OAuth2 client)
- Gmail OAuth2 (same OAuth2 client)

All Google credentials can use the same OAuth2 client ID/secret.

## Version History Notes

Recent major fixes (v1.1.6-1.1.9):
- Fixed Google Drive query parameter errors (template literals issue)
- Fixed binary data loss at spreadsheet creation
- Fixed "Received undefined" at upload node
- Enhanced error notification reliability with multi-tier fallbacks
- Added binary data validation with enhanced checks

See individual changelog files in `docs/CHANGELOG_v*.md` for detailed fix information.

## Testing Approach

**Unit Tests**: Test node logic in isolation with mock contexts
**Integration Tests**: Manual testing in n8n with real receipts
**Regression Tests**: Specific tests for previous bugs (e.g., binary data handling)

When fixing bugs:
1. Add a regression test first
2. Fix the code
3. Verify test passes
4. Sync to workflow
5. Test in n8n

## File Structure Notes

```
nodes/          # Custom code node implementations (source of truth)
tests/          # Jest unit tests for each node
scripts/        # sync-nodes.js automation script
workflows/      # n8n workflow JSON files (generated, don't edit code here)
docs/           # Detailed documentation and changelogs
```

The `nodes/README.md` file contains comprehensive documentation on the custom code architecture.

## Rules

### Session Context Rules (MOST IMPORTANT - Always First)
Before starting ANY work:
- **⚠️ MUST read `.claude/sessions/context_session_x.md` file** to get full context (x being the session id)
- If file doesn't exist, create one to track this session
- Session context contains: what we did, overall plan, sub agent outputs, implementation results
- **Pass the context file path to sub agents** when launching them

After completing work:
- **⚠️ MUST update the `.claude/sessions/context_session_x.md` file** with implementation results
- Document: what you implemented, any deviations from plans, test results, issues encountered
- Ensure others can get full context of what you did

### Sub Agent Rules (CRITICAL - Never Skip)
**BEFORE starting work, check if your task requires a sub agent:**
- **⚠️ Modifying n8n workflows or custom nodes?** → MUST use `n8n-automation-expert` FIRST
- **⚠️ Creating/updating documentation?** → MUST use `code-scribe` FIRST
- See "Sub Agents" section below for detailed examples

**Why this matters:**
- Sub agents create detailed plans ensuring consistency and quality
- They have specialized expertise for their domains
- Plans prevent common mistakes and follow project patterns
- Implementation without plans leads to rework and bugs

## Sub Agents

### Available Sub Agents

1. **n8n-automation-expert**
   - **Use for:** ALL tasks related to modifying the n8n workflow or custom nodes
   - **Examples:**
     - Fixing bugs in `nodes/*.js` files
     - Adding new workflow nodes
     - Changing workflow logic or connections
     - Modifying error handling in the workflow
   - **They provide:** Detailed implementation plan for workflow changes

2. **code-scribe**
   - **Use for:** ALL tasks related to writing, updating, and maintaining documentation
   - **Examples:**
     - Creating changelog files
     - Updating README.md
     - Writing new documentation files
     - Updating existing docs
   - **They provide:** Documentation plan and structure

### How Sub Agents Work

**Important:** Sub agents create detailed plans but do NO implementation. You do the actual implementation based on their plan.

#### Step-by-Step Process

1. **Before starting work:**
   - Check if your task matches any sub agent's scope (see examples above)
   - If yes, you MUST use the sub agent first

2. **Launch the sub agent:**
   ```
   Task tool → subagent_type: "n8n-automation-expert" or "code-scribe"
   Include: Session context file path (.claude/sessions/context_session_x.md)
   ```

3. **Wait for the plan:**
   - Sub agent will analyze the task
   - They will create a detailed plan
   - They will output the path to their plan document

4. **Read the plan thoroughly:**
   - Review all steps and recommendations
   - Understand the rationale behind the approach
   - Ask questions if anything is unclear

5. **Implement based on the plan:**
   - Follow the plan's guidance
   - Only deviate if you have a good reason
   - Document any deviations in the session context

6. **Update session context:**
   - Document what you implemented
   - Note any differences from the plan
   - Record results and test outcomes

### Common Mistake to Avoid

❌ **Wrong:** "This is a simple fix to a node, I'll just do it directly"
✅ **Right:** "This modifies a node, so I need to consult n8n-automation-expert first"

❌ **Wrong:** "I'll just update the README quickly"
✅ **Right:** "This updates documentation, so I need to consult code-scribe first"

The sub agent workflow exists to ensure consistency, quality, and proper planning. Always use it when applicable.