/**
 * pnpm seed:mumbai-bars [--refresh] [--dry-run] [--sql <dir>]
 *
 * Bars, pubs, lounges, clubs and breweries across the Mumbai region (2026-12-01, human
 * request: "many bars and pubs are missing; add bars and pubs in the Mumbai region, not
 * others, for now"). Source: Overture Maps Places (open data), never Zomato, Swiggy or Google.
 *
 * Region: Greater Mumbai plus Thane, Navi Mumbai, Mira-Bhayandar, Vasai-Virar and
 * Kalyan-Dombivli (a box around the Mumbai Metropolitan Region's core). Only bar-type places
 * are imported; every other kind of place outside Greater Mumbai stays out for now.
 * Imported with city "Mumbai" so they show in Mumbai's Explore and Near me.
 *
 *   default      import into the database in .env.local via admin_import_overture (secret key)
 *   --sql <dir>  write idempotent SQL batches for a hosted database's SQL editor instead
 * Re-running is safe: places already imported (by Overture id) are skipped, and places that
 * already exist under another source are linked rather than duplicated.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DuckDBInstance } from '@duckdb/node-api';
import { createClient } from '@supabase/supabase-js';
import { config as loadEnv } from 'dotenv';
import type { BrandDef } from './osm/transform';
import { dedupeRows, toImportRow, type ImportRow, type OvertureRow } from './overture/transform';

loadEnv({ path: '.env.local' });

const RELEASE = '2026-10-21.0';
const S3 = `s3://overturemaps-us-west-2/release/${RELEASE}`;
// South to Uran/Panvel, north to Virar, east to Kalyan-Dombivli and Kharghar.
const BBOX = { xmin: 72.74, xmax: 73.25, ymin: 18.85, ymax: 19.5 };
const CACHE = join('data', 'raw', `overture-mumbai-region-bars-${RELEASE}.json`);
const CITY = 'Mumbai';
// Bar-like Overture categories (basic or taxonomy). The mapping in overture/transform decides.
const BASIC = ['bar', 'lounge', 'dance_club', 'brewery'];
const TAXONOMY = [
  'gastropub',
  'bar_and_grill_restaurant',
  'pub',
  'irish_pub',
  'beer_garden',
  'brewpub',
];

const argv = process.argv.slice(2);
const REFRESH = argv.includes('--refresh');
const DRY_RUN = argv.includes('--dry-run');
const sqlIdx = argv.indexOf('--sql');
const SQL_DIR = sqlIdx >= 0 ? argv[sqlIdx + 1] : undefined;

const list = (xs: string[]) => xs.map((x) => `'${x}'`).join(',');

async function fetchBars(): Promise<OvertureRow[]> {
  if (!REFRESH && existsSync(CACHE)) {
    console.log(`  using cached ${CACHE}`);
    return JSON.parse(readFileSync(CACHE, 'utf8')) as OvertureRow[];
  }
  console.log(`  querying Overture ${RELEASE} for bars in the Mumbai region (~1-2 min)...`);
  const db = await DuckDBInstance.create(':memory:');
  const c = await db.connect();
  await c.run(
    "INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET geometry_always_xy = true;",
  );
  const reader = await c.runAndReadAll(`
    SELECT p.id, p.names.primary AS name, ST_Y(p.geometry) AS lat, ST_X(p.geometry) AS lng,
           p.confidence, p.basic_category, p.taxonomy.primary AS cat, p.operating_status,
           p.brand.names.primary AS brand
    FROM read_parquet('${S3}/theme=places/type=place/*', hive_partitioning=1) p
    WHERE p.bbox.xmin BETWEEN ${BBOX.xmin} AND ${BBOX.xmax}
      AND p.bbox.ymin BETWEEN ${BBOX.ymin} AND ${BBOX.ymax}
      AND (p.basic_category IN (${list(BASIC)}) OR p.taxonomy.primary IN (${list(TAXONOMY)}))`);
  const rows = reader.getRowObjectsJson() as unknown as OvertureRow[];
  mkdirSync(join('data', 'raw'), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(rows));
  return rows;
}

/** The RPC payload: everything except the local-only confidence score. */
function toPayload(r: ImportRow): Omit<ImportRow, 'confidence'> {
  const { confidence, ...rest } = r;
  void confidence;
  return rest;
}

const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** Places imported earlier as restaurants that are really pubs: make them bars. */
const RETYPE_SQL = `-- Pubs imported earlier as restaurants (gastropubs, bar and grills): show them as bars.
update public.places
   set type = 'bar'
 where type = 'restaurant'
   and category in (${list(TAXONOMY)})
   and status not in ('merged', 'closed');
`;

function writeSql(rows: ImportRow[], dir: string) {
  mkdirSync(dir, { recursive: true });
  const size = 2000; // the Supabase SQL editor rejects very large queries (~1 MB)
  const batches = Math.ceil(rows.length / size);
  for (let i = 0; i < batches; i++) {
    const part = rows.slice(i * size, (i + 1) * size).map(toPayload);
    const file = join(dir, `mumbai-bars-${String(i + 1).padStart(2, '0')}-of-${batches}.sql`);
    writeFileSync(
      file,
      `-- SKOOP: Mumbai region bars and pubs, batch ${i + 1}/${batches} (idempotent; run in any order)\n` +
        `select * from public.admin_import_overture(${sqlString(JSON.stringify(part))}::jsonb);\n` +
        (i === batches - 1 ? `\n${RETYPE_SQL}` : ''),
      'utf8',
    );
    console.log(`  wrote ${file}`);
  }
}

async function main() {
  console.log('1/3 Fetching bars and pubs');
  const raw = await fetchBars();
  const brands = JSON.parse(readFileSync(join('data', 'brands.json'), 'utf8')) as BrandDef[];
  const mapped = raw
    .map((r) => toImportRow(r, brands))
    .filter((r): r is ImportRow => r !== null && r.type === 'bar')
    .map((r) => ({ ...r, city: CITY }));
  const rows = dedupeRows(mapped);
  const byCat = new Map<string, number>();
  for (const r of rows) byCat.set(r.category ?? '-', (byCat.get(r.category ?? '-') ?? 0) + 1);
  console.log(
    `  ${raw.length} candidates -> ${mapped.length} open bars -> ${rows.length} after dedupe`,
  );
  console.log(
    `  by category: ${[...byCat]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}`,
  );
  if (DRY_RUN) return;

  if (SQL_DIR) {
    console.log('2/3 Writing SQL batches');
    writeSql(rows, SQL_DIR);
    return;
  }

  console.log('2/3 Importing');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  let inserted = 0;
  let linked = 0;
  let skipped = 0;
  for (let i = 0; i < rows.length; i += 1000) {
    const { data, error } = await db.rpc('admin_import_overture', {
      p_rows: rows.slice(i, i + 1000).map(toPayload),
    });
    if (error) throw error;
    const r = (data as { inserted: number; linked: number; skipped: number }[])[0];
    inserted += r?.inserted ?? 0;
    linked += r?.linked ?? 0;
    skipped += r?.skipped ?? 0;
  }
  console.log(`  inserted ${inserted}, linked to existing ${linked}, already there ${skipped}`);
  console.log('3/3 Done. (Retype old gastropubs to bars with the SQL in --sql mode, or below.)');
  console.log(RETYPE_SQL);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
