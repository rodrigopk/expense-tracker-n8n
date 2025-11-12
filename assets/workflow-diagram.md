# Workflow Diagrams

Visual representation of both expense tracking workflows.

## Receipt Processing Workflow

### Main Flow

```
┌─────────────────────┐
│  Telegram Trigger   │ ◄─── User sends photo
│  (Listen for msgs)  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Check Photo        │
│  Exists?            │
└──────┬──────┬───────┘
       │      │
    YES│      │NO
       │      └──────────────┐
       ▼                     ▼
┌──────────────────┐  ┌─────────────────┐
│ Send Processing  │  │ Send "Please    │
│ Message          │  │ send photo"     │
│ "🔄 Processing"  │  └─────────────────┘
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Download Receipt │
│ from Telegram    │
└────────┬─────────┘
         │
         ▼
┌──────────────────────────┐
│ Analyze Receipt with AI  │
│ (GPT-4 Vision)           │
│ Extract:                 │
│ - Total, Currency        │
│ - Merchant, Date         │
│ - Category               │
│ - Payment Method         │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Parse and Validate Data  │
│ - Clean JSON             │
│ - Set defaults           │
│ - Generate filenames     │
│ - Create month names     │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Check Drive Folder       │
│ Exists?                  │
│ (Search for month folder)│
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Folder Needs Creation?   │
└───┬──────────────────┬───┘
    │                  │
   YES                NO
    │                  │
    ▼                  │
┌───────────────────┐  │
│ Create Drive      │  │
│ Folder            │  │
│ "Expenses_Jan_25" │  │
└───────┬───────────┘  │
        │              │
        └──────┬───────┘
               │
               ▼
┌──────────────────────────┐
│ Merge Folder ID          │
│ (From check or create)   │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Upload Receipt to Drive  │
│ - Unique filename        │
│ - Store in month folder  │
│ - Get web link           │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Append to Google Sheets  │
│ - Create sheet if needed │
│ - Add expense row        │
│ - Link to receipt        │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Add Sheet Headers        │
│ (If new sheet)           │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Update Summary Section   │
│ - SUMIF formulas         │
│ - Category totals        │
│ - Payment method totals  │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Delete Processing        │
│ Message                  │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│ Send Success Message     │
│ ✅ Receipt processed!    │
│ 💰 Details...            │
│ 🔗 Receipt link          │
└──────────────────────────┘
```

### Error Handling Flow

```
     ┌─── ANY NODE ERROR ───┐
     │                      │
     ▼                      ▼
┌─────────────────────────────┐
│ Format Error Message        │
│ - Check error type          │
│ - Create user-friendly msg  │
│ - File download error?      │
│ - Receipt parsing error?    │
│ - Google API error?         │
│ - Network error?            │
│ - Unknown error?            │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│ Processing Message Exists?  │
│ (Check if msg was sent)     │
└───┬──────────────────────┬──┘
    │                      │
   YES                    NO
    │                      │
    ▼                      │
┌──────────────────────┐   │
│ Delete Processing    │   │
│ Message              │   │
└────────┬─────────────┘   │
         │                 │
         └────────┬────────┘
                  │
                  ▼
┌─────────────────────────────┐
│ Send Error Message          │
│ ❌ User-friendly error      │
│ 💡 Suggestions to fix       │
└─────────────────────────────┘
```

### Node Connections

**Error Outputs** (red lines):
- Download Receipt → Format Error
- Analyze Receipt → Format Error
- Parse and Validate → Format Error
- Check Drive Folder → Format Error
- Create Drive Folder → Format Error
- Merge Folder ID → Format Error
- Upload Receipt → Format Error
- Append to Sheets → Format Error
- Add Sheet Headers → Format Error
- Update Summary Section → Format Error
- Delete Processing Message → Format Error

---

## Weekly Summary Workflow

### Main Flow

```
┌──────────────────────────┐
│  Schedule Trigger        │
│  Cron: 0 9 * * 1         │
│  (Every Monday 9 AM)     │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Calculate Date Range    │
│  - Today                 │
│  - 7 days ago            │
│  - Current month name    │
│  - Previous month name   │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Read Current Month      │
│  Sheet                   │
│  (e.g., "January 2025")  │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Need Previous Month?    │
│  (Week spans 2 months?)  │
└───┬──────────────────┬───┘
    │                  │
   YES                NO
    │                  │
    ▼                  │
┌───────────────────┐  │
│ Read Previous     │  │
│ Month Sheet       │  │
└───────┬───────────┘  │
        │              │
        └──────┬───────┘
               │
               ▼
┌──────────────────────────┐
│  Merge Month Data        │
│  (Combine both months)   │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Analyze Weekly Data     │
│  - Filter last 7 days    │
│  - Calculate totals      │
│  - Group by category     │
│  - Group by payment      │
│  - Count transactions    │
└────────┬─────────────────┘
         │
         ▼
┌──────────────────────────┐
│  Has Expenses?           │
└───┬──────────────────┬───┘
    │                  │
   YES                NO
    │                  │
    ▼                  ▼
┌───────────────────┐  ┌────────────────┐
│ Format Email      │  │ Log No         │
│ Content           │  │ Expenses       │
│ - HTML template   │  │ (Exit)         │
│ - Category table  │  └────────────────┘
│ - Payment table   │
│ - Transactions    │
└───────┬───────────┘
        │
        ▼
┌──────────────────────────┐
│  Send Weekly Summary     │
│  Email via Gmail         │
│  📊 Weekly Expense Report│
└──────────────────────────┘
```

### Email Template Structure

```
┌─────────────────────────────────────┐
│  📊 Weekly Expense Summary          │
│  Jan 6, 2025 - Jan 13, 2025         │ ◄── Header (Gradient)
├─────────────────────────────────────┤
│                                     │
│  ┌───────────────────────────────┐ │
│  │   Total Spent This Week       │ │
│  │   $567.89                     │ │ ◄── Total Box
│  │   12 transactions             │ │
│  └───────────────────────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 💰 Spending by Category       │ │
│  ├───────────────┬───────────────┤ │
│  │ Groceries     │ $234.56       │ │
│  │ Eating Out    │ $123.45       │ │
│  │ Transport     │  $89.12       │ │ ◄── Category Table
│  │ Entertainment │  $67.89       │ │
│  │ Other         │  $52.87       │ │
│  └───────────────┴───────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 💳 Spending by Payment Method │ │
│  ├───────────────┬───────────────┤ │
│  │ Credit Card   │ $345.67       │ │
│  │ Debit Card    │ $189.01       │ │ ◄── Payment Table
│  │ Cash          │  $33.21       │ │
│  └───────────────┴───────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 📝 Recent Transactions        │ │
│  ├──────┬─────────┬─────┬───────┤ │
│  │ Date │Merchant │ Cat │Amount │ │
│  ├──────┼─────────┼─────┼───────┤ │
│  │01/13 │Walmart  │Groc │$87.65 │ │
│  │01/12 │Shell    │Tran │$45.00 │ │ ◄── Transactions
│  │01/11 │Starbucks│Eat  │$12.50 │ │
│  │...   │...      │...  │...    │ │
│  └──────┴─────────┴─────┴───────┘ │
│                                     │
│  This is an automated summary      │ ◄── Footer
│  Generated by n8n Workflow         │
└─────────────────────────────────────┘
```

---

## Data Flow Architecture

### System Overview

```
┌───────────────┐
│   Telegram    │
│   (User)      │
└───────┬───────┘
        │ 📸 Receipt Photo
        ▼
┌───────────────┐
│     n8n       │
│  Workflows    │
└───┬───────┬───┘
    │       │
    │       └─────────────────┐
    │                         │
    │ 🤖 Image               │ 📊 Data
    ▼                         ▼
┌────────────┐          ┌──────────────┐
│  OpenAI    │          │ Google       │
│  GPT-4     │          │ Sheets       │
│  Vision    │          └──────────────┘
└────────────┘                 │
    │                          │ 💾 Store
    │ 📄 Extracted Data        ▼
    ▼                   ┌──────────────┐
┌────────────┐         │ Google       │
│   n8n      │────────▶│ Drive        │
│  Process   │ 📁 Upload└──────────────┘
└────────────┘
    │
    │ ✅ Confirmation
    ▼
┌────────────┐
│ Telegram   │
│ (User)     │
└────────────┘
```

### Weekly Summary Data Flow

```
┌────────────────┐
│  Cron Timer    │
│  (Monday 9AM)  │
└────────┬───────┘
         │ 🕐 Trigger
         ▼
┌────────────────┐
│     n8n        │
│  Workflow      │
└────────┬───────┘
         │ 📖 Read
         ▼
┌────────────────┐
│ Google Sheets  │
│ (Expense Data) │
└────────┬───────┘
         │ 📊 Last 7 days
         ▼
┌────────────────┐
│     n8n        │
│  Analyze &     │
│  Format        │
└────────┬───────┘
         │ 📧 HTML Email
         ▼
┌────────────────┐
│     Gmail      │
│  (Send Email)  │
└────────┬───────┘
         │ 📬 Deliver
         ▼
┌────────────────┐
│     User       │
│  (Inbox)       │
└────────────────┘
```

---

## Google Sheets Structure

### Monthly Sheet Layout

```
Row 1:  ┌────────┬──────────┬──────────┬─────────────┬──────────┬────────┬─────────┬──────────┐
        │  Date  │ Merchant │ Category │Payment Meth │   Card   │ Amount │ Receipt │ Running  │
        │        │          │          │             │ Details  │        │  Link   │  Total   │
        ├────────┼──────────┼──────────┼─────────────┼──────────┼────────┼─────────┼──────────┤
Row 2:  │01/15/25│ Walmart  │Groceries │Credit Card  │Visa *1234│$123.45 │ [Link]  │ $123.45  │
        ├────────┼──────────┼──────────┼─────────────┼──────────┼────────┼─────────┼──────────┤
Row 3:  │01/14/25│ Shell    │Transport │Debit Card   │MC *5678  │ $45.00 │ [Link]  │ $168.45  │
        ├────────┼──────────┼──────────┼─────────────┼──────────┼────────┼─────────┼──────────┤
Row 4:  │01/13/25│Starbucks │Eating Out│Credit Card  │Visa *1234│ $12.50 │ [Link]  │ $180.95  │
        │  ...   │   ...    │   ...    │    ...      │   ...    │  ...   │   ...   │   ...    │
        └────────┴──────────┴──────────┴─────────────┴──────────┴────────┴─────────┴──────────┘

Row 102: ┌──────────────────────────────┐
         │        SUMMARY               │
         ├──────────────────┬───────────┤
Row 103: │                  │           │
         ├──────────────────┼───────────┤
Row 104: │ By Category      │  Amount   │
         ├──────────────────┼───────────┤
Row 105: │ Groceries        │ $345.67   │ ◄── =SUMIF(C:C,"Groceries",F:F)
         ├──────────────────┼───────────┤
Row 106: │ Clothing         │  $89.99   │ ◄── =SUMIF(C:C,"Clothing",F:F)
         ├──────────────────┼───────────┤
Row 107: │ Eating Out       │ $156.78   │ ◄── =SUMIF(C:C,"Eating Out",F:F)
         ├──────────────────┼───────────┤
Row 108: │ Transportation   │ $123.45   │ ◄── =SUMIF(C:C,"Transportation",F:F)
         ├──────────────────┼───────────┤
Row 109: │ Entertainment    │  $67.89   │ ◄── =SUMIF(C:C,"Entertainment",F:F)
         ├──────────────────┼───────────┤
Row 110: │ Healthcare       │  $45.00   │ ◄── =SUMIF(C:C,"Healthcare",F:F)
         ├──────────────────┼───────────┤
Row 111: │ Utilities        │  $89.12   │ ◄── =SUMIF(C:C,"Utilities",F:F)
         ├──────────────────┼───────────┤
Row 112: │ Other            │  $34.56   │ ◄── =SUMIF(C:C,"Other",F:F)
         ├──────────────────┼───────────┤
Row 113: │                  │           │
         ├──────────────────┼───────────┤
Row 114: │ TOTAL            │ $952.46   │ ◄── =SUM(B105:B112)
         └──────────────────┴───────────┘
```

---

## Timing Diagrams

### Receipt Processing Timeline

```
User Action                n8n Workflow              External APIs           User Sees
───────────────────────────────────────────────────────────────────────────────────────
📸 Send photo
    │
    ├───────────▶ Trigger receives
    │                │
    │                ├─ Validate photo
    │                │
    │                └─ Send "Processing"────────────────────────────────▶ 🔄 Processing...
    │                    │
    │                    ├─ Download photo ──────▶ Telegram API
    │                    │                             │
    │                    │                        (1-2 sec)
    │                    │                             │
    │                    ├─ Send to AI ─────────▶ OpenAI API
    │                    │                             │
    │                    │                        (5-10 sec)
    │                    │                             │
    │                    ├─ Parse response
    │                    │
    │                    ├─ Check/Create folder ─▶ Google Drive
    │                    │                             │
    │                    │                        (1-2 sec)
    │                    │                             │
    │                    ├─ Upload receipt ──────▶ Google Drive
    │                    │                             │
    │                    │                        (2-3 sec)
    │                    │                             │
    │                    ├─ Update sheet ────────▶ Google Sheets
    │                    │                             │
    │                    │                        (1-2 sec)
    │                    │                             │
    │                    ├─ Delete "Processing"
    │                    │
    │                    └─ Send success ───────────────────────────────▶ ✅ Receipt saved!
    │                                                                      💰 Details...
    │                                                                      🔗 Link
───────────────────────────────────────────────────────────────────────────────────────
Total: 10-20 seconds
```

### Weekly Summary Timeline

```
System Action              n8n Workflow              External APIs
──────────────────────────────────────────────────────────────────────
Monday 9:00 AM
    │
    ├───────────▶ Cron trigger fires
    │                │
    │                ├─ Calculate dates
    │                │
    │                ├─ Read sheet(s) ──────────▶ Google Sheets
    │                │                                 │
    │                │                            (1-2 sec)
    │                │                                 │
    │                ├─ Filter & analyze
    │                │   (0.5 sec)
    │                │
    │                ├─ Format HTML email
    │                │   (0.5 sec)
    │                │
    │                └─ Send email ─────────────▶ Gmail API
    │                                                  │
    │                                             (1-2 sec)
    │                                                  │
User receives email ◀──────────────────────────────────┘

Total: 3-5 seconds
```

---

## Legend

**Symbols**:
- ┌─┐ │ └─┘ ├─┤ : Box drawing
- ▶ ▼ ◀ ▲ : Directional arrows
- ─ │ : Connecting lines
- 🔄 📸 📊 💾 🤖 : Process indicators
- ✅ ❌ : Status indicators
- 📧 📬 🕐 : Communication icons

**Flow Types**:
- Solid lines (─): Main execution path
- Dotted lines (...): Optional paths
- Double lines (═): Error paths
- Arrows (▶): Data flow direction

---

**Diagram Version**: 1.0
**Last Updated**: 2025-01-09
