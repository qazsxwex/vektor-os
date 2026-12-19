-- ============================================================================
-- Vektor OS — Demo Seed Data
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
-- Contains 100% fictional organizations and contacts (no real personal info):
--   * 5 clients across starter / growth / enterprise segments
--   * 10 work items across 6 operational categories & all 5 workflow statuses
--     (including 2 overdue high-priority items for risk alerts)
--   * 30 linked checklist line items with realistic quantities & unit prices
-- ============================================================================

begin;

truncate table public.checklist_items, public.work_items, public.clients cascade;

-- ----------------------------------------------------------------------------
-- 1. Fictional Clients (5)
-- ----------------------------------------------------------------------------
insert into public.clients (id, name, organization, contact_label, segment, status, created_at)
values
  (
    'c1000000-0000-4000-8000-000000000001',
    'Elena Vance',
    'Northstar Studio',
    'ops@northstar-studio.example',
    'enterprise',
    'active',
    now() - interval '45 days'
  ),
  (
    'c1000000-0000-4000-8000-000000000002',
    'Marcus Thorne',
    'Kinetix Logistics',
    'dispatch@kinetix-freight.example',
    'enterprise',
    'active',
    now() - interval '38 days'
  ),
  (
    'c1000000-0000-4000-8000-000000000003',
    'Aria Chen',
    'Solace Hospitality Group',
    'events@solace-group.example',
    'growth',
    'active',
    now() - interval '30 days'
  ),
  (
    'c1000000-0000-4000-8000-000000000004',
    'Devon Patel',
    'Apex Roasters Co.',
    'supply@apex-roasters.example',
    'starter',
    'active',
    now() - interval '21 days'
  ),
  (
    'c1000000-0000-4000-8000-000000000005',
    'Sofia Lindqvist',
    'Lumina MedTech Labs',
    'facilities@lumina-med.example',
    'growth',
    'paused',
    now() - interval '14 days'
  );

-- ----------------------------------------------------------------------------
-- 2. Work Items (10 across 6 categories and all 5 statuses)
-- ----------------------------------------------------------------------------
insert into public.work_items (
  id, code, title, category, status, priority, amount, due_at, client_id, created_at
)
values
  -- Overdue High-Priority #1
  (
    'a2000000-0000-4000-8000-000000000101',
    'VK-101',
    'Q1 Flagship Hardware Launch Kit',
    'Product Launch',
    'in_progress',
    'high',
    14800,
    now() - interval '3 days',
    'c1000000-0000-4000-8000-000000000001',
    now() - interval '18 days'
  ),
  -- Overdue High-Priority #2
  (
    'a2000000-0000-4000-8000-000000000102',
    'VK-102',
    'Cold-Chain Express Delivery Batch #42',
    'Delivery Batch',
    'review',
    'high',
    6450,
    now() - interval '18 hours',
    'c1000000-0000-4000-8000-000000000002',
    now() - interval '9 days'
  ),
  -- Active High-Priority Upcoming
  (
    'a2000000-0000-4000-8000-000000000103',
    'VK-103',
    'Interactive Storefront & Checkout Redesign',
    'Website Redesign',
    'in_progress',
    'high',
    18500,
    now() + interval '5 days',
    'c1000000-0000-4000-8000-000000000001',
    now() - interval '15 days'
  ),
  -- Active In-Progress Medium
  (
    'a2000000-0000-4000-8000-000000000104',
    'VK-104',
    'CNC & Packaging Line Preventive Maintenance',
    'Equipment Maintenance',
    'in_progress',
    'medium',
    4200,
    now() + interval '3 days',
    'c1000000-0000-4000-8000-000000000002',
    now() - interval '7 days'
  ),
  -- Backlog High-Priority
  (
    'a2000000-0000-4000-8000-000000000105',
    'VK-105',
    'Annual Founders Summit AV & Stage Setup',
    'Event Setup',
    'backlog',
    'high',
    12900,
    now() + interval '9 days',
    'c1000000-0000-4000-8000-000000000003',
    now() - interval '5 days'
  ),
  -- Completed Consulting Sprint
  (
    'a2000000-0000-4000-8000-000000000106',
    'VK-106',
    'RevOps & Inventory Workflow Consulting Sprint',
    'Consulting Sprint',
    'completed',
    'medium',
    9600,
    now() - interval '6 days',
    'c1000000-0000-4000-8000-000000000003',
    now() - interval '22 days'
  ),
  -- Completed Delivery Batch
  (
    'a2000000-0000-4000-8000-000000000107',
    'VK-107',
    'Specialty Wholesale Roast Batch — 480 Units',
    'Delivery Batch',
    'completed',
    'low',
    5280,
    now() - interval '10 days',
    'c1000000-0000-4000-8000-000000000004',
    now() - interval '20 days'
  ),
  -- Backlog Medium
  (
    'a2000000-0000-4000-8000-000000000108',
    'VK-108',
    'Cleanroom Calibration & Sensor Replacement',
    'Equipment Maintenance',
    'backlog',
    'medium',
    7350,
    now() + interval '14 days',
    'c1000000-0000-4000-8000-000000000005',
    now() - interval '4 days'
  ),
  -- Review Medium
  (
    'a2000000-0000-4000-8000-000000000109',
    'VK-109',
    'B2B Wholesale Portal UX Refresh',
    'Website Redesign',
    'review',
    'medium',
    8900,
    now() + interval '2 days',
    'c1000000-0000-4000-8000-000000000004',
    now() - interval '12 days'
  ),
  -- Cancelled Event Setup
  (
    'a2000000-0000-4000-8000-000000000110',
    'VK-110',
    'Pop-Up Tasting Lounge Booth Fabrication',
    'Event Setup',
    'cancelled',
    'low',
    3100,
    now() - interval '4 days',
    'c1000000-0000-4000-8000-000000000003',
    now() - interval '16 days'
  );

-- ----------------------------------------------------------------------------
-- 3. Checklist Items (30 linked tasks / billable line items across VK-101..110)
-- ----------------------------------------------------------------------------
insert into public.checklist_items (work_item_id, title, qty, unit_price, is_done)
values
  -- VK-101 ($14,800 total, 2/3 done)
  ('a2000000-0000-4000-8000-000000000101', 'Industrial 3D Product Render Suite', 4, 1450, true),
  ('a2000000-0000-4000-8000-000000000101', 'Retail Packaging Die-Line & Proofing', 1, 4200, true),
  ('a2000000-0000-4000-8000-000000000101', 'Press Kit Microsite & Spec Sheets', 1, 4800, false),

  -- VK-102 ($6,450 total, 2/3 done)
  ('a2000000-0000-4000-8000-000000000102', 'Insulated Thermal Pallet Staging', 15, 220, true),
  ('a2000000-0000-4000-8000-000000000102', 'Telemetry Logger Calibration & Seal Check', 15, 110, true),
  ('a2000000-0000-4000-8000-000000000102', 'Customs Manifest & Final Receiver Sign-Off', 1, 1500, false),

  -- VK-103 ($18,500 total, 2/4 done)
  ('a2000000-0000-4000-8000-000000000103', 'Design System Tokens & Component Library', 1, 5500, true),
  ('a2000000-0000-4000-8000-000000000103', 'Product Configurator UI Prototype', 1, 4800, true),
  ('a2000000-0000-4000-8000-000000000103', 'One-Page Express Checkout Integration', 1, 5200, false),
  ('a2000000-0000-4000-8000-000000000103', 'Mobile 375px QA & Core Web Vitals Audit', 1, 3000, false),

  -- VK-104 ($4,200 total, 1/3 done)
  ('a2000000-0000-4000-8000-000000000104', 'Spindle Bearing Ultrasonic Inspection', 2, 750, true),
  ('a2000000-0000-4000-8000-000000000104', 'Conveyor Servo Belt Replacement Kit', 3, 600, false),
  ('a2000000-0000-4000-8000-000000000104', 'Safety Interlock Load Test & Certification', 1, 900, false),

  -- VK-105 ($12,900 total, 0/3 done)
  ('a2000000-0000-4000-8000-000000000105', 'LED Wall Rigging & Dual-Projection Array', 1, 6400, false),
  ('a2000000-0000-4000-8000-000000000105', 'Wireless Lavalier & Spatial Audio Desk', 8, 500, false),
  ('a2000000-0000-4000-8000-000000000105', 'Live Broadcast Switcher & Rehearsal Run', 1, 2500, false),

  -- VK-106 ($9,600 total, 3/3 done)
  ('a2000000-0000-4000-8000-000000000106', 'Current-State ERP & Order Bottleneck Audit', 1, 3200, true),
  ('a2000000-0000-4000-8000-000000000106', 'Automated Reorder Threshold Playbook', 1, 3600, true),
  ('a2000000-0000-4000-8000-000000000106', 'Team Enablement Workshop (2 Sessions)', 2, 1400, true),

  -- VK-107 ($5,280 total, 3/3 done)
  ('a2000000-0000-4000-8000-000000000107', 'Single-Origin Bean Roasting & Cupping QA', 240, 11, true),
  ('a2000000-0000-4000-8000-000000000107', 'Espresso Blend Nitrogen-Flush Bagging', 240, 9, true),
  ('a2000000-0000-4000-8000-000000000107', 'Regional Courier Freight Dispatch', 4, 120, true),

  -- VK-108 ($7,350 total, 0/3 done)
  ('a2000000-0000-4000-8000-000000000108', 'HEPA Differential Pressure Sensor Swap', 5, 650, false),
  ('a2000000-0000-4000-8000-000000000108', 'ISO Class-7 Particle Counter Calibration', 2, 1300, false),
  ('a2000000-0000-4000-8000-000000000108', 'Compliance Logbook & Validation Report', 1, 1500, false),

  -- VK-109 ($8,900 total, 2/3 done)
  ('a2000000-0000-4000-8000-000000000109', 'Tiered Volume Pricing Calculator UI', 1, 3400, true),
  ('a2000000-0000-4000-8000-000000000109', 'Saved Reorder Templates & CSV Import', 1, 3300, true),
  ('a2000000-0000-4000-8000-000000000109', 'Accessibility & Contrast Sign-Off', 1, 2200, false),

  -- VK-110 ($3,100 total, 0/2 done)
  ('a2000000-0000-4000-8000-000000000110', 'Modular Aluminum Framing & Signage Print', 1, 2100, false),
  ('a2000000-0000-4000-8000-000000000110', 'Venue Electrical Drop & Transport Booking', 1, 1000, false);

commit;
