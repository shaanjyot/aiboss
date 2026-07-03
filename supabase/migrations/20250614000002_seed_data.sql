-- Seed default plans and agent registry

INSERT INTO plans (name, display_name, price_monthly_inr, features, limits) VALUES
  ('starter', 'Starter', 999,
   '["chat", "inventory", "basic_reports", "whatsapp_100"]'::jsonb,
   '{"users": 2, "products": 500, "ocr_credits": 50, "voice_minutes": 30}'::jsonb),
  ('growth', 'Growth', 2999,
   '["chat", "inventory", "accounting", "whatsapp_unlimited", "ai_insights", "ocr"]'::jsonb,
   '{"users": 10, "products": 5000, "ocr_credits": 500, "voice_minutes": 300}'::jsonb),
  ('enterprise', 'Enterprise', 9999,
   '["all", "ai_cfo", "mcp_connectors", "advanced_analytics", "priority_support"]'::jsonb,
   '{"users": -1, "products": -1, "ocr_credits": -1, "voice_minutes": -1}'::jsonb);

INSERT INTO permissions (resource, action, description) VALUES
  ('products', 'read', 'View products'),
  ('products', 'write', 'Create and edit products'),
  ('inventory', 'read', 'View inventory'),
  ('inventory', 'write', 'Manage inventory movements'),
  ('purchases', 'read', 'View purchases'),
  ('purchases', 'write', 'Create purchases'),
  ('sales', 'read', 'View sales'),
  ('sales', 'write', 'Create sales'),
  ('expenses', 'read', 'View expenses'),
  ('expenses', 'write', 'Create expenses'),
  ('reports', 'read', 'View reports'),
  ('accounting', 'read', 'View accounting data'),
  ('accounting', 'write', 'Manage accounting entries'),
  ('settings', 'read', 'View settings'),
  ('settings', 'write', 'Manage settings'),
  ('users', 'read', 'View team members'),
  ('users', 'write', 'Manage team members'),
  ('ai', 'use', 'Use AI features'),
  ('whatsapp', 'use', 'Use WhatsApp integration');

INSERT INTO agent_registry (name, display_name, description, version) VALUES
  ('business-context', 'Business Context Agent', 'Maintains business profile and settings', '1.0.0'),
  ('transaction-understanding', 'Transaction Understanding Agent', 'Converts NL/voice/images to structured transactions', '1.0.0'),
  ('inventory', 'Inventory Agent', 'Inventory operations and forecasting', '1.0.0'),
  ('accounting', 'Accounting Agent', 'Accounting entries and reports', '1.0.0'),
  ('vendor-intelligence', 'Vendor Intelligence Agent', 'Vendor performance analysis', '1.0.0'),
  ('customer-intelligence', 'Customer Intelligence Agent', 'Customer risk and collections', '1.0.0'),
  ('finance', 'Finance Agent', 'Profitability analysis', '1.0.0'),
  ('ai-cfo', 'AI CFO Agent', 'Cash flow forecasting and business health', '1.0.0'),
  ('hidden-cost', 'Hidden Cost Agent', 'Detects cost leakages', '1.0.0'),
  ('communication', 'Communication Agent', 'WhatsApp, email, SMS', '1.0.0'),
  ('ocr', 'OCR Agent', 'Invoice and document processing', '1.0.0'),
  ('voice', 'Voice Agent', 'Multilingual voice conversations', '1.0.0'),
  ('human-escalation', 'Human Escalation Agent', 'Clarifications when confidence is low', '1.0.0');
