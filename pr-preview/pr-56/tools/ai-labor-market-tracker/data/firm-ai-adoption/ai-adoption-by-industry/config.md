---
short_label: AI Adoption by Industry
charts:
- chartType: line
  title: BTOS adoption rate overall and by industry — {sector}
  source: U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); Authors' calculations.
  note: Respondents indicating that they don’t know whether they have used AI are omitted from the calculation.
    The vertical dashed line denotes a change in questionnaire wording that increased measured adoption.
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
  - '11'
  - '21'
  - '22'
  - '23'
  - '31'
  - '42'
  - '44'
  - '48'
  - '51'
  - '52'
  - '53'
  - '54'
  - '55'
  - '56'
  - '61'
  - '62'
  - '71'
  - '72'
  - '81'
  series_colors:
    '10': black
    '11': '#0072B2'
    '21': '#E69F00'
    '22': '#8856BF'
    '23': '#2A8B3A'
    '31': '#B8302C'
    '42': '#CC79A7'
    '44': '#7A5230'
    '48': '#3934b2'
    '51': '#b25e34'
    '52': '#34b283'
    '53': '#a834b2'
    '54': '#97b234'
    '55': '#3473b2'
    '56': '#b2344e'
    '61': '#34b23e'
    '62': '#6334b2'
    '71': '#b28834'
    '72': '#34b2ad'
    '81': '#b23492'
  series_styles:
    '10':
      bold: true
  series_labels:
    '10': Overall
    '11': Agriculture, forestry, fishing and hunting
    '21': Mining, quarrying, and oil and gas extraction
    '22': Utilities
    '23': Construction
    '31': Manufacturing (31–33)
    '42': Wholesale trade
    '44': Retail trade (44–45)
    '48': Transportation and warehousing (48–49)
    '51': Information
    '52': Finance and insurance
    '53': Real estate and rental and leasing
    '54': Professional, scientific, and technical services
    '55': Management of companies and enterprises
    '56': Administrative and support and waste management and remediation services
    '61': Educational services
    '62': Health care and social assistance
    '71': Arts, entertainment, and recreation
    '72': Accommodation and food services
    '81': Other services (except public administration)
  data: data.csv
  selectors:
  - id: sector
    kind: single
    ui: title-inline
    default: all
    options:
    - id: all
      label: All sectors
    - id: '11'
      label: Agriculture, forestry, fishing and hunting
      color: '#0072B2'
    - id: '21'
      label: Mining, quarrying, and oil and gas extraction
      color: '#E69F00'
    - id: '22'
      label: Utilities
      color: '#8856BF'
    - id: '23'
      label: Construction
      color: '#2A8B3A'
    - id: '31'
      label: Manufacturing (31–33)
      color: '#B8302C'
    - id: '42'
      label: Wholesale trade
      color: '#CC79A7'
    - id: '44'
      label: Retail trade (44–45)
      color: '#7A5230'
    - id: '48'
      label: Transportation and warehousing (48–49)
      color: '#3934b2'
    - id: '51'
      label: Information
      color: '#b25e34'
    - id: '52'
      label: Finance and insurance
      color: '#34b283'
    - id: '53'
      label: Real estate and rental and leasing
      color: '#a834b2'
    - id: '54'
      label: Professional, scientific, and technical services
      color: '#97b234'
    - id: '55'
      label: Management of companies and enterprises
      color: '#3473b2'
    - id: '56'
      label: Administrative and support and waste management and remediation services
      color: '#b2344e'
    - id: '61'
      label: Educational services
      color: '#34b23e'
    - id: '62'
      label: Health care and social assistance
      color: '#6334b2'
    - id: '71'
      label: Arts, entertainment, and recreation
      color: '#b28834'
    - id: '72'
      label: Accommodation and food services
      color: '#34b2ad'
    - id: '81'
      label: Other services (except public administration)
      color: '#b23492'
---
