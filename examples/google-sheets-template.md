# Google Sheets Template Structure

This document describes the structure and formulas for the expense tracking spreadsheet.

## Spreadsheet Setup

### Spreadsheet Name
```
Expense Tracker
```

### Sheet Naming Convention
Each month gets its own sheet tab:
```
January 2025
February 2025
March 2025
...
```

**Format**: `[Month Name] [Year]`

---

## Sheet Structure

Each monthly sheet has two main sections:
1. **Data Section** (Rows 1-100): Individual expense entries
2. **Summary Section** (Rows 102+): Aggregated totals and formulas

---

## Data Section (Rows 1-100)

### Column Headers (Row 1)

| Column | Header | Data Type | Description |
|--------|--------|-----------|-------------|
| A | Date | Date | Transaction date (YYYY-MM-DD) |
| B | Merchant | Text | Store or merchant name |
| C | Category | Text | Expense category |
| D | Payment Method | Text | How payment was made |
| E | Card Details | Text | Last 4 digits and card type |
| F | Amount | Currency | Transaction amount |
| G | Receipt Link | URL | Link to receipt in Google Drive |
| H | Running Total | Formula | Cumulative sum |

### Header Formatting (Optional)

```
Background Color: #667eea (Purple-Blue)
Text Color: #ffffff (White)
Font Weight: Bold
Text Alignment: Center
Font Size: 11pt
Border: All borders, solid line
```

### Data Rows (Rows 2-100)

#### Example Data

```
Row 2:
A2: 2025-01-15
B2: Walmart
C2: Groceries
D2: Credit Card
E2: Visa ****1234
F2: 123.45
G2: https://drive.google.com/file/d/abc123/view
H2: =F2

Row 3:
A3: 2025-01-14
B3: Shell Gas Station
C3: Transportation
D3: Debit Card
E3: MC ****5678
F3: 45.00
G3: https://drive.google.com/file/d/def456/view
H3: =H2+F3

Row 4:
A4: 2025-01-13
B4: Starbucks
C4: Eating Out
D4: Credit Card
E4: Visa ****1234
F4: 12.50
G4: https://drive.google.com/file/d/ghi789/view
H4: =H3+F4
```

### Column Formatting

**Date Column (A)**:
```
Format: Date
Format pattern: yyyy-MM-dd
Example: 2025-01-15
```

**Merchant Column (B)**:
```
Format: Plain text
Width: 150px
```

**Category Column (C)**:
```
Format: Plain text
Valid values:
  - Groceries
  - Clothing
  - Eating Out
  - Transportation
  - Entertainment
  - Healthcare
  - Utilities
  - Other
```

**Payment Method Column (D)**:
```
Format: Plain text
Valid values:
  - Cash
  - Credit Card
  - Debit Card
```

**Card Details Column (E)**:
```
Format: Plain text
Pattern: [Card Type] ****[Last 4]
Examples:
  - Visa ****1234
  - Mastercard ****5678
  - Amex ****9012
```

**Amount Column (F)**:
```
Format: Currency
Currency: $ (or your local currency)
Decimal places: 2
Negative values: (123.45)
Example: $123.45
```

**Receipt Link Column (G)**:
```
Format: Hyperlink
Display text: "View Receipt" or URL
Example: =HYPERLINK("https://drive.google.com/...", "View")
```

**Running Total Column (H)**:
```
Format: Currency
Formula pattern:
  H2: =F2
  H3: =H2+F3
  H4: =H3+F4
  ...
```

---

## Summary Section (Rows 102+)

### Layout

```
Row 102: ═══════════════════════════════════════════
         SUMMARY
         ═══════════════════════════════════════════

Row 104: By Category                        Amount
         ───────────────────────────────────────────
Row 105: Groceries                          [Formula]
Row 106: Clothing                           [Formula]
Row 107: Eating Out                         [Formula]
Row 108: Transportation                     [Formula]
Row 109: Entertainment                      [Formula]
Row 110: Healthcare                         [Formula]
Row 111: Utilities                          [Formula]
Row 112: Other                              [Formula]

Row 113: ───────────────────────────────────────────
Row 114: TOTAL                              [Formula]
         ═══════════════════════════════════════════

Row 116: By Payment Method                  Amount
         ───────────────────────────────────────────
Row 117: Credit Card                        [Formula]
Row 118: Debit Card                         [Formula]
Row 119: Cash                               [Formula]
         ───────────────────────────────────────────
Row 120: TOTAL                              [Formula]
```

### Exact Cell Contents

#### Summary Header

**A102**: `SUMMARY`
- Font size: 14pt
- Font weight: Bold
- Alignment: Left

**B102**: (empty)

#### Category Breakdown

**A104**: `By Category`
**B104**: `Amount`

**A105**: `Groceries`
**B105**: `=SUMIF(C:C,"Groceries",F:F)`

**A106**: `Clothing`
**B106**: `=SUMIF(C:C,"Clothing",F:F)`

**A107**: `Eating Out`
**B107**: `=SUMIF(C:C,"Eating Out",F:F)`

**A108**: `Transportation`
**B108**: `=SUMIF(C:C,"Transportation",F:F)`

**A109**: `Entertainment`
**B109**: `=SUMIF(C:C,"Entertainment",F:F)`

**A110**: `Healthcare`
**B110**: `=SUMIF(C:C,"Healthcare",F:F)`

**A111**: `Utilities`
**B111**: `=SUMIF(C:C,"Utilities",F:F)`

**A112**: `Other`
**B112**: `=SUMIF(C:C,"Other",F:F)`

**A114**: `TOTAL`
**B114**: `=SUM(B105:B112)`

#### Payment Method Breakdown

**A116**: `By Payment Method`
**B116**: `Amount`

**A117**: `Credit Card`
**B117**: `=SUMIF(D:D,"Credit Card",F:F)`

**A118**: `Debit Card`
**B118**: `=SUMIF(D:D,"Debit Card",F:F)`

**A119**: `Cash`
**B119**: `=SUMIF(D:D,"Cash",F:F)`

**A120**: `TOTAL`
**B120**: `=SUM(B117:B119)`

### Summary Section Formatting

**Category Labels (A105-A112)**:
```
Alignment: Left
Font weight: Normal
```

**Payment Method Labels (A117-A119)**:
```
Alignment: Left
Font weight: Normal
```

**Amount Cells (B105-B112, B117-B119)**:
```
Format: Currency
Alignment: Right
Number format: $#,##0.00
```

**Total Rows (A114, B114, A120, B120)**:
```
Font weight: Bold
Background color: #f3f3f3 (Light gray)
Border: Top border, medium weight
```

---

## Advanced Formulas

### Running Total with Error Handling

```excel
# In H2 (first data row):
=IF(F2="","",F2)

# In H3 and below:
=IF(F3="","",IF(H2="",F3,H2+F3))
```

This prevents errors when rows are empty.

### Conditional Formatting Rules

**Amount Column (F)**:
```
Rule 1: Amount > 100
  Background: #fff3cd (Light yellow)

Rule 2: Amount > 500
  Background: #f8d7da (Light red)
  Text color: #721c24 (Dark red)
```

**Category Column (C)**:
```
Apply color coding:
  Groceries: #d4edda (Light green)
  Eating Out: #fff3cd (Light yellow)
  Entertainment: #cce5ff (Light blue)
  Transportation: #f8d7da (Light red)
  Healthcare: #e2e3e5 (Light gray)
```

### Data Validation

**Category Column (C2:C100)**:
```
Criteria: List from a range
List: Groceries, Clothing, Eating Out, Transportation, Entertainment, Healthcare, Utilities, Other
Show dropdown: Yes
Reject invalid: Yes
Show validation help text: "Select expense category"
```

**Payment Method Column (D2:D100)**:
```
Criteria: List from a range
List: Cash, Credit Card, Debit Card
Show dropdown: Yes
Reject invalid: Yes
```

**Amount Column (F2:F100)**:
```
Criteria: Number > 0
Error message: "Amount must be greater than 0"
```

---

## Additional Sheets (Optional)

### Annual Summary Sheet

Create a sheet named "Annual Summary" with:

```
        Jan    Feb    Mar    Apr    May    Jun    Jul    Aug    Sep    Oct    Nov    Dec    TOTAL
Groceries    =Jan!B105 =Feb!B105 ...                                                          =SUM(B2:M2)
Clothing     =Jan!B106 =Feb!B106 ...                                                          =SUM(B3:M3)
Eating Out   =Jan!B107 =Feb!B107 ...                                                          =SUM(B4:M4)
...
TOTAL        =SUM(B2:B9) =SUM(C2:C9) ...                                                      =SUM(B10:M10)
```

### Category Budgets Sheet

Create a sheet named "Budgets" with:

```
Category          Monthly Budget    YTD Spent    Remaining    % Used
Groceries         $500.00          =Jan!B105    =B2-C2       =C2/B2
Clothing          $200.00          =Jan!B106    =B3-C3       =C3/B3
Eating Out        $300.00          =Jan!B107    =B4-C4       =C4/B4
Transportation    $250.00          =Jan!B108    =B5-C5       =C5/B5
Entertainment     $150.00          =Jan!B109    =B6-C6       =C6/B6
Healthcare        $100.00          =Jan!B110    =B7-C7       =C7/B7
Utilities         $200.00          =Jan!B111    =B8-C8       =C8/B8
Other             $100.00          =Jan!B112    =B9-C9       =C9/B9
```

With conditional formatting:
```
% Used > 0.9: Red background
% Used > 0.75: Yellow background
% Used < 0.5: Green background
```

---

## Manual Setup Instructions

If creating the sheet manually:

### 1. Create Spreadsheet
1. Go to [sheets.google.com](https://sheets.google.com/)
2. Click "Blank" spreadsheet
3. Name it "Expense Tracker"

### 2. Create First Sheet
1. Rename "Sheet1" to current month (e.g., "January 2025")
2. Add headers in Row 1:
   - A1: Date
   - B1: Merchant
   - C1: Category
   - D1: Payment Method
   - E1: Card Details
   - F1: Amount
   - G1: Receipt Link
   - H1: Running Total

### 3. Format Headers
1. Select row 1
2. Bold text
3. Center align
4. Background color: #667eea
5. Text color: white

### 4. Set Column Widths
- A (Date): 100px
- B (Merchant): 150px
- C (Category): 120px
- D (Payment Method): 120px
- E (Card Details): 120px
- F (Amount): 100px
- G (Receipt Link): 200px
- H (Running Total): 120px

### 5. Add Data Validation
See "Data Validation" section above

### 6. Create Summary Section
1. In A102, type "SUMMARY"
2. Skip to row 104
3. Add category breakdown (see layout above)
4. Add formulas (see formulas above)

### 7. Format Currency Cells
1. Select F:F (Amount column)
2. Format > Number > Currency
3. Select H:H (Running Total column)
4. Format > Number > Currency

### 8. Protect Sheet (Optional)
1. Data > Protect sheets and ranges
2. Protect "Summary Section" (rows 102-120)
3. Allow: "Show a warning when editing"

---

## Sample Data for Testing

Use this sample data to test your setup:

```csv
Date,Merchant,Category,Payment Method,Card Details,Amount,Receipt Link
2025-01-15,Walmart,Groceries,Credit Card,Visa ****1234,123.45,https://drive.google.com/sample1
2025-01-14,Shell,Transportation,Debit Card,MC ****5678,45.00,https://drive.google.com/sample2
2025-01-13,Starbucks,Eating Out,Credit Card,Visa ****1234,12.50,https://drive.google.com/sample3
2025-01-12,Target,Clothing,Credit Card,Visa ****1234,89.99,https://drive.google.com/sample4
2025-01-11,Netflix,Entertainment,Credit Card,Visa ****1234,15.99,https://drive.google.com/sample5
```

Expected Summary Results:
- Groceries: $123.45
- Clothing: $89.99
- Eating Out: $12.50
- Transportation: $45.00
- Entertainment: $15.99
- Other: $0.00
- **TOTAL**: $286.93

---

## Export Template

You can also create a template and share it:

1. Create spreadsheet as described above
2. Add sample data (optional)
3. File > Make a copy
4. Share > Get link
5. Set to "Anyone with the link can view"
6. Distribute template link

---

## Integration with n8n Workflow

The workflow automatically:
- Creates new monthly sheets when needed
- Adds headers to new sheets
- Appends expense data to next available row
- Updates summary formulas
- Links receipts from Google Drive

**Important**: Update `YOUR_SPREADSHEET_ID` in both workflows with your actual spreadsheet ID.

---

**Template Version**: 1.0
**Last Updated**: 2025-01-09
**Compatible with**: Google Sheets, Excel (with modifications)
