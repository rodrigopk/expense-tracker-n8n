# Setup Guide - Expense Tracker with n8n

This comprehensive guide will walk you through setting up the entire expense tracking system from scratch.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [n8n Installation](#n8n-installation)
3. [Telegram Bot Setup](#telegram-bot-setup)
4. [OpenAI API Setup](#openai-api-setup)
5. [Google Cloud Project Setup](#google-cloud-project-setup)
6. [Google Sheets Preparation](#google-sheets-preparation)
7. [n8n Credentials Configuration](#n8n-credentials-configuration)
8. [Workflow Import and Configuration](#workflow-import-and-configuration)
9. [Testing](#testing)
10. [Customization](#customization)

---

## Prerequisites

Before starting, ensure you have:

- [ ] Active email account (Gmail recommended for OAuth2)
- [ ] Telegram account
- [ ] OpenAI account with API access
- [ ] Google account
- [ ] Credit card for Google Cloud (free tier available)
- [ ] Basic understanding of APIs and OAuth2
- [ ] n8n instance (self-hosted or cloud)

**Estimated Setup Time**: 45-60 minutes

---

## n8n Installation

### Option 1: n8n Cloud (Recommended for Beginners)

1. Visit [n8n.cloud](https://n8n.cloud/)
2. Sign up for an account
3. Choose a plan (free tier available)
4. Access your instance URL: `https://your-instance.app.n8n.cloud`

### Option 2: Self-Hosted with Docker

```bash
# Create a directory for n8n data
mkdir -p ~/.n8n

# Run n8n container
docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  -v ~/.n8n:/home/node/.n8n \
  n8nio/n8n
```

Access at: `http://localhost:5678`

### Option 3: Self-Hosted with npm

```bash
# Install n8n globally
npm install -g n8n

# Start n8n
n8n start
```

**Initial Setup**:
1. Create admin account
2. Set up basic settings
3. Note your instance URL

---

## Telegram Bot Setup

### Step 1: Create Bot with BotFather

1. Open Telegram and search for `@BotFather`
2. Start a chat and send `/newbot`
3. Follow the prompts:
   ```
   BotFather: Alright, a new bot. How are we going to call it?
   You: Expense Tracker Bot

   BotFather: Good. Now let's choose a username for your bot.
   You: your_expense_tracker_bot
   ```

4. **Save the bot token** (looks like `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`)

### Step 2: Configure Bot Settings

```
# Set bot description
/setdescription
Select your bot
Send: "Send me your receipt photos and I'll track your expenses automatically!"

# Set bot commands
/setcommands
Select your bot
Send:
start - Start the expense tracker
help - Get help information
```

### Step 3: Get Your Chat ID (Optional)

To restrict bot to specific users:

1. Send a message to your bot
2. Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
3. Find `"chat":{"id":123456789}` in the response
4. Save this chat ID for later

---

## OpenAI API Setup

### Step 1: Create OpenAI Account

1. Visit [platform.openai.com](https://platform.openai.com/)
2. Sign up or log in
3. Complete account verification

### Step 2: Add Payment Method

1. Go to **Settings** > **Billing**
2. Click **Add payment method**
3. Enter credit card details
4. Set usage limits (recommended: $10-20/month for personal use)

### Step 3: Generate API Key

1. Navigate to **API Keys** in left sidebar
2. Click **Create new secret key**
3. Name it: "Expense Tracker n8n"
4. **Copy and save the key immediately** (you won't see it again)
5. Format: `sk-...`

### Step 4: Verify Access to GPT-4 Vision

1. Go to **Settings** > **Limits**
2. Ensure GPT-4 Vision is available
3. If not, you may need to add credits first

**Cost Estimate**: ~$0.01-0.02 per receipt analysis

---

## Google Cloud Project Setup

### Step 1: Create Google Cloud Project

1. Visit [console.cloud.google.com](https://console.cloud.google.com/)
2. Click **Select a project** > **New Project**
3. Project name: "Expense Tracker"
4. Click **Create**
5. Wait for project creation (30-60 seconds)

### Step 2: Enable Required APIs

1. In the search bar, type "APIs & Services"
2. Click **Enable APIs and Services**
3. Enable the following APIs (search for each):
   - ✅ **Google Drive API**
   - ✅ **Google Sheets API**
   - ✅ **Gmail API**

For each API:
- Click **Enable**
- Wait for confirmation
- Return to library for next API

### Step 3: Configure OAuth Consent Screen

1. Go to **APIs & Services** > **OAuth consent screen**
2. Choose **External** (unless you have Google Workspace)
3. Click **Create**

**App Information**:
- App name: `Expense Tracker`
- User support email: Your email
- Developer contact: Your email

**Scopes** (click Add or Remove Scopes):
- `https://www.googleapis.com/auth/drive`
- `https://www.googleapis.com/auth/spreadsheets`
- `https://www.googleapis.com/auth/gmail.send`

**Test Users** (for External apps):
- Add your Gmail address

Click **Save and Continue** through remaining steps.

### Step 4: Create OAuth2 Credentials

1. Go to **APIs & Services** > **Credentials**
2. Click **Create Credentials** > **OAuth client ID**
3. Application type: **Web application**
4. Name: `n8n Expense Tracker`

**Authorized redirect URIs**:
```
https://your-n8n-instance.com/rest/oauth2-credential/callback
```

Replace `your-n8n-instance.com` with:
- n8n Cloud: `your-instance.app.n8n.cloud`
- Self-hosted: Your domain or `localhost:5678`

5. Click **Create**
6. **Save**:
   - Client ID: `123456789.apps.googleusercontent.com`
   - Client Secret: `GOCSPX-...`

---

## Google Sheets Preparation

### Step 1: Create Expense Tracking Spreadsheet

1. Visit [sheets.google.com](https://sheets.google.com/)
2. Click **Blank** to create new spreadsheet
3. Name it: "Expense Tracker"

### Step 2: Get Spreadsheet ID

From the URL:
```
https://docs.google.com/spreadsheets/d/1abc123def456/edit
                                      ^^^^^^^^^^^^^^^^
                                      This is your Spreadsheet ID
```

**Save this ID** - you'll need it in the workflows.

### Step 3: Create First Month Sheet (Optional)

1. Rename "Sheet1" to current month (e.g., "January 2025")
2. Add headers in Row 1:
   ```
   A1: Date
   B1: Merchant
   C1: Category
   D1: Payment Method
   E1: Card Details
   F1: Amount
   G1: Receipt Link
   H1: Running Total
   ```

The workflow will auto-create sheets if they don't exist.

---

## n8n Credentials Configuration

### 1. Telegram API Credential

In n8n:
1. Go to **Credentials** > **New**
2. Search for "Telegram"
3. Select **Telegram API**
4. Enter:
   - Credential name: `Telegram Expense Bot`
   - Access Token: Your bot token from BotFather
5. Click **Create**

### 2. OpenAI API Credential

1. **Credentials** > **New**
2. Search for "OpenAI"
3. Select **OpenAI API**
4. Enter:
   - Credential name: `OpenAI GPT-4`
   - API Key: Your OpenAI key (sk-...)
5. Click **Create**

### 3. Google Sheets OAuth2

1. **Credentials** > **New**
2. Search for "Google Sheets"
3. Select **Google Sheets OAuth2 API**
4. Enter:
   - Credential name: `Google Sheets - Expenses`
   - Client ID: From Google Cloud Console
   - Client Secret: From Google Cloud Console
5. Click **Connect my account**
6. Sign in with Google
7. Grant all requested permissions
8. Verify "Connected" status

### 4. Google Drive OAuth2

1. **Credentials** > **New**
2. Search for "Google Drive"
3. Select **Google Drive OAuth2 API**
4. Enter:
   - Credential name: `Google Drive - Expenses`
   - Client ID: Same as Sheets
   - Client Secret: Same as Sheets
5. Click **Connect my account**
6. Sign in and grant permissions

### 5. Gmail OAuth2

1. **Credentials** > **New**
2. Search for "Gmail"
3. Select **Gmail OAuth2 API**
4. Enter:
   - Credential name: `Gmail - Expense Reports`
   - Client ID: Same as above
   - Client Secret: Same as above
5. Click **Connect my account**
6. Sign in and grant permissions

**Note**: You can use the same OAuth2 client for all Google services.

---

## Workflow Import and Configuration

### Step 1: Import Receipt Processing Workflow

1. In n8n, click **Workflows** in sidebar
2. Click **Add Workflow** > **Import from File**
3. Select `workflows/receipt-processing.json`
4. Click **Import**

### Step 2: Configure Receipt Processing Workflow

Go through each node and update:

**Telegram Trigger Node**:
- Select credential: `Telegram Expense Bot`

**Send Processing Message, Delete Message, Send Success/Error Nodes**:
- Select credential: `Telegram Expense Bot`

**Download Receipt Node**:
- Select credential: `Telegram Expense Bot`

**Analyze Receipt with AI Node**:
- Select credential: `OpenAI GPT-4`
- Verify configuration:
  - Resource: `image`
  - Operation: `analyze` (for langchain node) or `analyzeImage` (for legacy node)
  - Model: `gpt-4-vision-preview` (or `gpt-4o`)
  - Input Type: `binary`
  - Input Data Field Name: `data`
- Note: The workflow supports both the legacy OpenAI node and the newer langchain-based OpenAI node

**All Google Drive Nodes**:
- Select credential: `Google Drive - Expenses`

**All Google Sheets Nodes**:
- Select credential: `Google Sheets - Expenses`
- Update Document ID: Your Spreadsheet ID
- Replace `YOUR_SPREADSHEET_ID` with actual ID

### Step 3: Import Weekly Summary Workflow

1. **Add Workflow** > **Import from File**
2. Select `workflows/weekly-summary.json`
3. Click **Import**

### Step 4: Configure Weekly Summary Workflow

**Schedule Trigger Node**:
- Verify cron: `0 9 * * 1` (Monday 9 AM)
- Adjust timezone if needed

**Google Sheets Nodes**:
- Select credential: `Google Sheets - Expenses`
- Update Document ID: Your Spreadsheet ID

**Gmail Node**:
- Select credential: `Gmail - Expense Reports`
- Update "sendTo" email address

### Step 5: Save Both Workflows

Click **Save** for each workflow.

---

## Testing

### Test 1: Receipt Processing

1. **Activate** the Receipt Processing workflow
2. Open Telegram and find your bot
3. Send `/start` to begin
4. Send a clear photo of a receipt
5. Wait for processing (10-20 seconds)

**Expected Results**:
- ✅ "Processing..." message appears
- ✅ Processing message is deleted
- ✅ Success message with expense details
- ✅ Receipt link to Google Drive
- ✅ New entry in Google Sheets
- ✅ Receipt file in Google Drive folder

**Check**:
- Google Sheets has new row with data
- Google Drive has new folder (if first of month)
- Receipt image is uploaded
- Summary section shows updated totals

### Test 2: Manual Workflow Execution

In n8n:
1. Open Receipt Processing workflow
2. Click **Execute Workflow** manually
3. This won't work fully (needs Telegram trigger)
4. But check for credential errors

### Test 3: Weekly Summary (Manual Trigger)

1. Open Weekly Summary workflow
2. Click **Execute Workflow**
3. Check execution log
4. Verify email arrives (if you have expenses this week)

**Expected Results**:
- ✅ Email arrives with HTML formatting
- ✅ Correct date range
- ✅ Accurate totals
- ✅ Category breakdown
- ✅ Transaction details

---

## Customization

### Change Expense Categories

Edit in two places:

**1. AI Prompt** (Analyze Receipt node):
```javascript
category: The category of purchase. Choose from:
Groceries, Clothing, Eating Out, Transportation,
Entertainment, Healthcare, Utilities, Other, [YOUR_NEW_CATEGORY]
```

**2. Summary Formulas** (Update Summary Section node):
Add new row:
```
Your Category,=SUMIF(C:C,"Your Category",F:F)
```

### Change Email Schedule

Edit Schedule Trigger node:

**Cron expressions**:
- Daily 9 AM: `0 9 * * *`
- Monday & Friday 9 AM: `0 9 * * 1,5`
- First of month: `0 9 1 * *`
- Twice daily: `0 9,18 * * *`

### Restrict Bot to Specific Users

Add filter node after Telegram Trigger:

```javascript
// In IF node
$json.message.from.id === YOUR_CHAT_ID
```

### Change Currency

Edit "Parse and Validate Data" node:
```javascript
expenseData.currency = expenseData.currency || 'USD'; // Change from CAD
```

### Add More Fields

1. Update AI prompt with new field
2. Add column to Google Sheets
3. Update "Append to Google Sheets" node mapping
4. Update email template if desired

---

## Development Setup (For Contributors)

If you plan to modify custom code nodes or contribute to development:

### Step 1: Install Dependencies

```bash
cd expense-tracker-n8n
npm install
```

This installs Jest and other development dependencies.

### Step 2: Understanding the Structure

Custom code nodes are extracted into separate files:

```
nodes/
├── parse-and-validate.js      # Main parsing logic
├── merge-folder-id.js          # Folder ID management
└── format-error.js             # Error handling

tests/
├── parse-and-validate.test.js  # Tests for parsing
├── merge-folder-id.test.js     # Tests for folder logic
└── format-error.test.js        # Tests for errors
```

### Step 3: Making Changes

1. **Edit code** in `nodes/` directory
2. **Update tests** in `tests/` directory
3. **Run tests**: `npm test`
4. **Sync to workflow**: `npm run sync`
5. **Import** updated workflow to n8n

### Step 4: Testing Workflow

```bash
# Run all tests
npm test

# Run tests in watch mode (auto-rerun on changes)
npm test:watch

# Generate coverage report
npm test:coverage
```

### Step 5: Syncing Changes

```bash
# Check which nodes need syncing
npm run sync:check

# Sync code to workflow (runs tests first)
npm run sync
```

The sync script will:
- Run all tests to ensure quality
- Update the workflow JSON file
- Show which nodes were synced

### Step 6: Importing to n8n

After syncing:
1. Open n8n
2. Go to your workflow
3. Click menu → "Import from File"
4. Select `workflows/receipt-processing.json`
5. Test with a receipt

For detailed development documentation, see [nodes/README.md](../nodes/README.md).

---

## Next Steps

After successful setup:

1. ✅ **Send multiple test receipts** with different categories
2. ✅ **Verify all automations** work correctly
3. ✅ **Set up error monitoring** (check n8n execution history)
4. ✅ **Bookmark** your Google Sheets
5. ✅ **Add bot to home screen** on mobile
6. ✅ **Review** first weekly summary

## Troubleshooting

If you encounter issues, see [Troubleshooting Guide](troubleshooting.md).

Common first-time issues:
- OAuth2 credentials not connected
- Wrong spreadsheet ID
- Bot token incorrect
- APIs not enabled in Google Cloud
- n8n redirect URI mismatch

## Support Resources

- [n8n Documentation](https://docs.n8n.io/)
- [n8n Community Forum](https://community.n8n.io/)
- [OpenAI API Docs](https://platform.openai.com/docs/)
- [Google Cloud Documentation](https://cloud.google.com/docs)
- [Telegram Bot API](https://core.telegram.org/bots/api)

---

**Setup Complete!** You're ready to start tracking expenses automatically.
