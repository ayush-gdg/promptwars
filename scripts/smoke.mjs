const base = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000';
const checks = ['/api/health', '/api/countries', '/api/trips/lookup/DEMO01'];
let failed = false;
for (const path of checks) {
  const response = await fetch(`${base}${path}`);
  console.log(`${path} -> ${response.status}`);
  if (!response.ok) failed = true;
}
process.exit(failed ? 1 : 0);
