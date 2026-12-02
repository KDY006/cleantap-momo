begin;

CREATE TABLE IF NOT EXISTS public.family_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id TEXT UNIQUE NOT NULL,
  elder_name TEXT DEFAULT 'Mẹ',
  companion_name TEXT DEFAULT 'Minh (Con trai)',
  protection_level TEXT DEFAULT 'STRICT' CHECK (protection_level IN ('BASIC', 'STRICT')),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.url_cache (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  input_value TEXT UNIQUE NOT NULL,
  input_type TEXT NOT NULL CHECK (input_type IN ('URL', 'SEARCH')),
  risk_score INTEGER NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH')),
  category TEXT NOT NULL,
  is_apk_or_malware BOOLEAN DEFAULT FALSE,
  action TEXT NOT NULL CHECK (action IN ('ALLOW', 'WARN_AND_OFFER_HELP', 'BLOCK_AND_NOTIFY_COMPANION')),
  friendly_explanation_elder TEXT NOT NULL,
  companion_alert_title TEXT,
  companion_empathy_tip TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id TEXT NOT NULL,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('HIGH_RISK_BLOCKED', 'ELDER_HELP_REQUEST')),
  target_value TEXT NOT NULL,
  risk_score INTEGER DEFAULT 0,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  empathy_tip TEXT,
  status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED_SCAM', 'MARKED_SAFE')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

commit;
