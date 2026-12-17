---
short_label: Layoffs vs. AI Adoption
charts:
- chartType: scatter
  title: Layoffs rate vs. AI adoption — {sector}
  subtitle: Vertical is layoffs rate (level) and horizontal is AI adoption, each point is an industry-quarter
  source: U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); U.S. Bureau of Labor Statistics,
    Job Openings and Labor Turnover Survey (JOLTS); Authors' calculations.
  x_axis_title: Share using AI (quarterly mean)
  y_axis_title: Layoffs rate (quarterly mean)
  xAxisPolicy:
    min: 0
    max: 60
    tickCount: 5
  yAxisPolicy:
    min: 0
    max: 5
    tickCount: 5
  series_order:
  - '11'
  - '23'
  - '30'
  - '42'
  - '44'
  - '48'
  - '51'
  - '52'
  - '53'
  - '54'
  - '61'
  - '62'
  - '71'
  - '72'
  - '81'
  - '10'
  series_colors:
    '10': black
    '11': '#E69F00'
    '23': '#2A8B3A'
    '30': '#B8302C'
    '42': '#CC79A7'
    '44': '#7A5230'
    '48': '#3934b2'
    '51': '#b25e34'
    '52': '#34b283'
    '53': '#a834b2'
    '54': '#97b234'
    '61': '#34b23e'
    '62': '#6334b2'
    '71': '#b28834'
    '72': '#34b2ad'
    '81': '#b23492'
  series_labels:
    '10': Overall
    '11': Mining and logging
    '23': Construction
    '30': Manufacturing
    '42': Wholesale trade
    '44': Retail trade
    '48': Transportation, warehousing, and utilities
    '51': Information
    '52': Finance and insurance
    '53': Real estate and rental and leasing
    '54': Professional and business services
    '61': Private educational services
    '62': Health care and social assistance
    '71': Arts, entertainment, and recreation
    '72': Accommodation and food services
    '81': Other services
  data: data.csv
  selectors:
  - id: sector
    kind: single
    ui: title-inline
    default: '11'
    options:
    - id: '11'
      label: Mining and logging
      color: '#E69F00'
    - id: '23'
      label: Construction
      color: '#2A8B3A'
    - id: '30'
      label: Manufacturing
      color: '#B8302C'
    - id: '42'
      label: Wholesale trade
      color: '#CC79A7'
    - id: '44'
      label: Retail trade
      color: '#7A5230'
    - id: '48'
      label: Transportation, warehousing, and utilities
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
      label: Professional and business services
      color: '#97b234'
    - id: '61'
      label: Private educational services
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
      label: Other services
      color: '#b23492'
---
