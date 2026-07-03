-- Industry templates for AI BOSS onboarding

CREATE TABLE IF NOT EXISTS industry_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  business_type business_type NOT NULL,
  default_products JSONB NOT NULL DEFAULT '[]',
  default_units TEXT[] NOT NULL DEFAULT '{}',
  kpi_config JSONB NOT NULL DEFAULT '{}',
  gst_rules JSONB NOT NULL DEFAULT '{}',
  ai_prompts JSONB NOT NULL DEFAULT '{}',
  dashboard_config JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO industry_templates (slug, name, business_type, default_products, default_units, kpi_config) VALUES
  ('cement-dealer', 'Cement Dealer', 'construction_materials',
   '[{"name":"OPC 53 Grade Cement","unit":"bag","hsn":"25232930"},{"name":"PPC Cement","unit":"bag","hsn":"25232930"}]'::jsonb,
   ARRAY['bag', 'ton'],
   '{"primary_kpis":["inventory_turnover","receivable_days","transport_cost_ratio"]}'::jsonb),
  ('hardware-store', 'Hardware Store', 'hardware',
   '[{"name":"TMT Bar","unit":"kg","hsn":"72142090"},{"name":"Binding Wire","unit":"kg","hsn":"72171010"}]'::jsonb,
   ARRAY['kg', 'piece', 'box'],
   '{"primary_kpis":["margin_by_category","dead_stock_value","vendor_lead_time"]}'::jsonb),
  ('fmcg-distributor', 'FMCG Distributor', 'fmcg',
   '[{"name":"Sample SKU","unit":"carton","hsn":"00000000"}]'::jsonb,
   ARRAY['carton', 'box', 'piece'],
   '{"primary_kpis":["route_coverage","scheme_utilization","return_rate"]}'::jsonb),
  ('building-materials', 'Building Materials', 'construction_materials',
   '[{"name":"River Sand","unit":"ton","hsn":"25059000"},{"name":"AAC Blocks","unit":"piece","hsn":"68101110"}]'::jsonb,
   ARRAY['ton', 'bag', 'piece'],
   '{"primary_kpis":["project_wise_margin","delivery_sla","stockout_frequency"]}'::jsonb);
