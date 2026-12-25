# ADR-012: Admin Reports (S11.3, part 3)

- **Status:** Accepted (Step `S11.3`, reports part)
- **Date:** 2026-12-25

## Context
Plan §8.12 and §11.2 ask for sales by day and service, top products and designs, top 10 customers, new versus returning customers, repeat rate, average order, spend per service and CSV export. Owner and manager only (§11.3).

## Decision
- **Three read-only RPCs** (`20261225100000_admin_reports.sql`): `sales_report`, `customer_report`, `top_customers`. Each checks the role itself with `require_staff('manager')`. pgTAP `17_admin_reports`.
- **Which orders count:** sales use every order except cancelled, declined and expired, by the day it was placed, the same rule as the dashboard. Customer spend and average use completed orders only (§8.12 rule 3). Both rules are written on the screens.
- **Periods** are Colombo days: this month, last month, 90 days, this year, all time. Columns are days up to a month, weeks up to about four months, months beyond that.
- **New** means the customer's first order ever was in that month. **Repeat rate** is the share of customers in the period with two or more orders by its end.
- **Charts are our own HTML columns, without a chart library**, loaded on demand (§14). One tab stop with arrow keys, a readout, and a table under each chart. The colours are tokens `chart-1` and `chart-2`, checked for colour blindness and contrast in both themes.
- **Each section exports its own CSV** (UTF-8 with BOM). Exports are audited as `reports.export` with the report name and row count. Top customers exports up to 100.

## Consequences
- Revenue includes delivery and COD fees; product sales are before order discounts, so the two do not add up to the same figure.
- An order cancelled later disappears from the day it was placed.
