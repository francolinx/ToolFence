// Inserts sample audit rows into Supabase so the dashboard looks alive.
// Run:  npm run seed
// Needs VITE_SUPABASE_URL and a key with insert rights in the environment.
// For local seeding use the service_role key (NOT the anon key) to bypass RLS:
//   VITE_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed
import { createClient } from "@supabase/supabase-js";
import { sampleRows } from "./sampleRows";

const url = process.env.VITE_SUPABASE_URL;
const key =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error("Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or VITE_SUPABASE_ANON_KEY).");
  process.exit(1);
}

const supabase = createClient(url, key);

const { error } = await supabase.from("audit_log").insert(sampleRows);
if (error) {
  console.error("Seed failed:", error.message);
  process.exit(1);
}
console.log(`Inserted ${sampleRows.length} sample rows into audit_log.`);
