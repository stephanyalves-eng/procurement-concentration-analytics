# Data dictionary: `data/processed/contracts_clean.csv`

One row per procurement instrument (contract or commitment note) issued by the Ministry of Education
(órgão 26000) with initial term start between 2023-01-01 and 2025-12-31. Source: Compras.gov.br open data,
contracts module. Currency: Brazilian reais (BRL), nominal, not inflation-adjusted.

| Column | Type | Description |
|---|---|---|
| instrument_id | text | `managing_unit_code`\|contract number\|instrument type. Unique after cleaning. |
| year | integer | Year of the initial term start (`dataVigenciaInicial`). Used for all annual views. |
| start_date, end_date | date | Initial term start and end. `end_date` is blank when the source has none (8 raw rows). |
| managing_unit_code, managing_unit_name | text | Unidade gestora that signed the instrument. |
| instrument_type | text | Contract (Contrato) or commitment note (Empenho). |
| modality | text | Procurement modality, English label with the Portuguese term. |
| category | text | Spend category, English label (source `nomeCategoria`). |
| supplier_group_id | text | First 8 digits of the CNPJ (company root). Foreign registrations keep their full identifier. |
| supplier_name | text | Registered supplier name for this row. |
| supplier_group_name | text | Name of the group member with the largest contracted value. |
| contracted_value_brl | decimal | `valorGlobal`: recorded contracted value in nominal BRL. Payment data is outside the dataset. |
| value_missing_or_zero | 0/1 | 1 when the source value is zero or missing. Kept in counts, adds 0 to value. |

Not used: `valorAcumulado` (empty in 65% of raw rows, double counts amendments), `codigoSubcategoria` (88% empty).

Privacy: free-text fields are not kept, and CPF numbers inside sole-proprietor names are masked before the
raw records are saved (`scripts/redact.py`).
