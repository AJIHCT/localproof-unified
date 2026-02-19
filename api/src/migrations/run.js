const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

async function migrate() {
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  const sql = fs.readFileSync(path.join(__dirname, '001_schema.sql'), 'utf8');

  // Split into individual statements and run each
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));

  let success = 0;
  let failed = 0;

  for (const stmt of statements) {
    const { error } = await supabase.rpc('exec_sql', { query: stmt });
    if (error) {
      // Try via REST — if exec_sql doesn't exist, guide user to SQL editor
      console.error(`Statement failed: ${stmt.substring(0, 60)}...`);
      console.error(`Error: ${error.message}`);
      failed++;
    } else {
      success++;
    }
  }

  if (failed > 0) {
    console.log(`\n${success} succeeded, ${failed} failed.`);
    console.log('\nThe Supabase JS client cannot run raw DDL. Please run the migration SQL directly:');
    console.log('1. Open your Supabase dashboard > SQL Editor');
    console.log('2. Paste the contents of: api/src/migrations/001_schema.sql');
    console.log('3. Click Run');
  } else {
    console.log(`Migration completed: ${success} statements`);
  }
}

migrate();
