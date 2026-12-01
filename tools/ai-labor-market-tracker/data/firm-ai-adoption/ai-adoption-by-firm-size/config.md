---
short_label: AI Adoption by Firm Size
charts:
- chartType: line
  title: AI adoption rate by firm size — {empsize}
  source: U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); U.S. Bureau of Labor Statistics,
    Quarterly Census of Employment and Wages (QCEW); Authors' calculations.
  note: Respondents indicating that they don’t know whether they have used AI are omitted from the calculation.
    The vertical dashed line denotes a change in questionnaire wording that increased measured adoption.
    Overall is an employment-weighted average of the size-class rates, weighted by QCEW first-quarter
    private employment by establishment size; size classes are by number of employees at the firm.
  xAxisPolicy:
    markers:
    - x: 2025Q4
      label: Question change
      showLabel: true
      color: '#999999'
      strokeWidth: 1.5
  yAxisPolicy:
    min: 0
    max: 60
    tickCount: 5
    autoWiden:
      step: 10
  series_order:
  - '10'
  - A
  - B
  - C
  - D
  - E
  - F
  - G
  series_colors:
    '10': black
    A: '#64B9FC'
    B: '#49A3E6'
    C: '#308DCF'
    D: '#0F77B8'
    E: '#0062A1'
    F: '#004E8B'
    G: '#003A75'
  series_styles:
    '10':
      bold: true
  series_labels:
    '10': Overall (employment-weighted)
    A: 1 to 4 employees
    B: 5 to 9 employees
    C: 10 to 19 employees
    D: 20 to 49 employees
    E: 50 to 99 employees
    F: 100 to 249 employees
    G: 250 or more employees
  data: data.csv
  selectors:
  - id: empsize
    kind: single
    ui: title-inline
    default: all
    options:
    - id: all
      label: All size classes
    - id: A
      label: 1 to 4 employees
      color: '#64B9FC'
    - id: B
      label: 5 to 9 employees
      color: '#49A3E6'
    - id: C
      label: 10 to 19 employees
      color: '#308DCF'
    - id: D
      label: 20 to 49 employees
      color: '#0F77B8'
    - id: E
      label: 50 to 99 employees
      color: '#0062A1'
    - id: F
      label: 100 to 249 employees
      color: '#004E8B'
    - id: G
      label: 250 or more employees
      color: '#003A75'
---
