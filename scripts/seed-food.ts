/**
 * pnpm seed:food <preset> [--refresh] [--dry-run] [--sql <dir>] [--env <file>]
 *   presets: maharashtra (pnpm seed:maharashtra), jaipur (pnpm seed:jaipur)
 *
 * Every restaurant, cafe, bar, bakery, sweet shop and street-food stall that Overture Maps
 * knows inside a state or district (2026-12-09, human requests: "each and every restaurant,
 * cafe and bar in Mumbai and Maharashtra", then "entire Jaipur"). Open data only, never
 * Zomato, Swiggy or Google (CLAUDE.md rules 7-8).
 *
 * Jaipur: the whole Jaipur district (Overture county boundary), every place under city "Jaipur",
 * one area per town ("Chomu, Jaipur"). Maharashtra, as below; Thane city is filed as "Thane".
 *
 * Clipped to Overture's Maharashtra state boundary. Each place gets a district from the
 * district boundary it falls in; places in the Mumbai metro box (Greater Mumbai, Thane, Navi
 * Mumbai, Mira-Bhayandar, Vasai-Virar, Kalyan-Dombivli) are filed under city "Mumbai" so they
 * show in Mumbai's Explore, the rest under their district ("Nashik", "Nagpur", ...).
 * Areas: one per district, plus each town/city (Overture locality) that has places in it.
 *
 *   default      import into the database in .env.local (or --env file) with the secret key
 *   --sql <dir>  write idempotent SQL batches for a hosted database's SQL editor instead
 * Re-running is safe: areas upsert on slug, places skip known Overture ids, and places that
 * already exist under another source (OSM, user-added) are linked rather than duplicated.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DuckDBInstance } from '@duckdb/node-api';
import { createClient } from '@supabase/supabase-js';
import { config as loadEnv } from 'dotenv';
import { slugify } from './osm/text';
import type { BrandDef } from './osm/transform';
import { dedupeRows, toImportRow, type ImportRow, type OvertureRow } from './overture/transform';

const argv = process.argv.slice(2);
const arg = (name: string) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
loadEnv({ path: arg('--env') ?? '.env.local', override: true });

const RELEASE = '2026-11-18.0';
const S3 = `s3://overturemaps-us-west-2/release/${RELEASE}`;
const REFRESH = argv.includes('--refresh');
const DRY_RUN = argv.includes('--dry-run');
const SQL_DIR = arg('--sql');

type Box = { xmin: number; xmax: number; ymin: number; ymax: number };
// Mumbai metro (same box as seed:mumbai-bars): filed under city "Mumbai".
const MUMBAI_BOX: Box = { xmin: 72.74, xmax: 73.25, ymin: 18.85, ymax: 19.5 };

type Preset = {
  label: string;
  /** Overture state (division subtype 'region') the import is clipped to. */
  state: string;
  /** Outer box of that state (lets DuckDB skip files); the polygons do the real clipping. */
  box: Box;
  /** Only these districts (regex on the Overture county name); all of the state if absent. */
  districts?: string;
  /** Area slug prefix. */
  prefix: string;
  /** City a place is filed under. */
  cityFor: (p: { lat: number; lng: number; district: string; town: string | null }) => string;
  /** City an area is filed under (center = rough middle of its outline). */
  areaCity: (a: {
    district: string;
    name: string;
    kind: string;
    center: { lat: number; lng: number };
  }) => string;
};

const PRESETS: Record<string, Preset> = {
  maharashtra: {
    label: 'Maharashtra',
    state: 'Maharashtra',
    box: { xmin: 72.5, xmax: 80.95, ymin: 15.55, ymax: 22.1 },
    prefix: 'mh',
    // Thane city is its own city in the picker (human, 2026-12-09); the rest of the metro is Mumbai.
    cityFor: (p) =>
      p.town === 'Thane' ? 'Thane' : inBoxPt(p, MUMBAI_BOX) ? 'Mumbai' : districtName(p.district),
    areaCity: (a) =>
      a.kind === 'district'
        ? a.district
        : a.name === 'Thane'
          ? 'Thane'
          : inBoxPt(a.center, MUMBAI_BOX)
            ? 'Mumbai'
            : a.district,
  },
  jaipur: {
    label: 'Jaipur district',
    state: 'Rajasthan',
    box: { xmin: 69.4, xmax: 78.3, ymin: 23.0, ymax: 30.2 },
    districts: '^Jaipur( Rural)?( District)?$',
    prefix: 'rj',
    cityFor: () => 'Jaipur',
    areaCity: () => 'Jaipur',
  },
};
const presetName = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'maharashtra';
const PRESET: Preset = (() => {
  const p = PRESETS[presetName];
  if (!p) throw new Error(`Unknown preset ${presetName}; use ${Object.keys(PRESETS).join(', ')}`);
  return p;
})();
const STATE_BOX = PRESET.box;
const CACHE = join('data', 'raw', `overture-${presetName}-${RELEASE}.json`);

function inBoxPt(r: { lat: number; lng: number }, b: Box): boolean {
  return r.lng >= b.xmin && r.lng <= b.xmax && r.lat >= b.ymin && r.lat <= b.ymax;
}

type Row = OvertureRow & { district: string; town: string | null; town_key: string | null };
type AreaRaw = {
  key: string;
  name: string;
  district: string;
  kind: 'district' | 'town';
  geojson: string;
};

const inBox = (a: string, b = STATE_BOX) =>
  `${a}.bbox.xmin BETWEEN ${b.xmin} AND ${b.xmax} AND ${a}.bbox.ymin BETWEEN ${b.ymin} AND ${b.ymax}`;

/** "Mumbai Suburban District" -> "Mumbai Suburban"; "Pune" -> "Pune". */
export const districtName = (raw: string) =>
  raw
    .replace(/\s+district$/i, '')
    .replace(/^mumbai (city|suburban)$/i, 'Mumbai')
    .trim();

async function fetchAll(): Promise<{ places: Row[]; areas: AreaRaw[] }> {
  if (!REFRESH && existsSync(CACHE)) {
    console.log(`  using cached ${CACHE}`);
    return JSON.parse(readFileSync(CACHE, 'utf8')) as { places: Row[]; areas: AreaRaw[] };
  }
  console.log(`  querying Overture ${RELEASE} for ${PRESET.label} (several minutes)...`);
  const db = await DuckDBInstance.create(':memory:');
  const c = await db.connect();
  await c.run(
    "INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET geometry_always_xy = true;",
  );
  const divisions = `read_parquet('${S3}/theme=divisions/type=division_area/*', hive_partitioning=1)`;
  await c.run(`
    CREATE TABLE state AS
      SELECT geometry AS geom FROM ${divisions} d
       WHERE ${inBox('d')} AND d.country = 'IN' AND d.subtype = 'region'
         AND d.names.primary = '${PRESET.state}'`);
  await c.run(`
    CREATE TABLE districts AS
      SELECT d.id AS key, d.names.primary AS name, d.geometry AS geom
        FROM ${divisions} d, state s
       WHERE ${inBox('d')} AND d.country = 'IN' AND d.subtype = 'county'
         AND d.names.primary IS NOT NULL
         AND ST_Within(ST_PointOnSurface(d.geometry), s.geom)
         ${PRESET.districts ? `AND regexp_matches(d.names.primary, '${PRESET.districts}')` : ''}`);
  await c.run(`
    CREATE TABLE towns AS
      SELECT DISTINCT d.id AS key, d.names.primary AS name, d.geometry AS geom
        FROM ${divisions} d, districts x
       WHERE ${inBox('d')} AND d.country = 'IN' AND d.subtype = 'locality'
         AND d.names.primary IS NOT NULL
         AND ST_Within(ST_PointOnSurface(d.geometry), x.geom)`);
  await c.run(`
    CREATE TABLE pts AS
      SELECT p.id, p.names.primary AS name, ST_Y(p.geometry) AS lat, ST_X(p.geometry) AS lng,
             p.confidence, p.basic_category, p.taxonomy.primary AS cat, p.operating_status,
             p.brand.names.primary AS brand, p.geometry AS geom
        FROM read_parquet('${S3}/theme=places/type=place/*', hive_partitioning=1) p
       WHERE ${inBox('p')} AND p.confidence >= 0.2`);
  const counts = await c.runAndReadAll(
    `SELECT (SELECT count(*) FROM state) s, (SELECT count(*) FROM districts) d, (SELECT count(*) FROM towns) t, (SELECT count(*) FROM pts) p`,
  );
  console.log('  state/districts/towns/candidates:', counts.getRowObjectsJson()[0]);
  const places = (
    await c.runAndReadAll(`
    WITH inside AS (
      SELECT p.*, d.name AS district
        FROM pts p JOIN districts d ON ST_Within(p.geom, d.geom)
    ),
    town AS (
      SELECT i.id, arg_min(t.name, ST_Area(t.geom)) AS town, arg_min(t.key, ST_Area(t.geom)) AS town_key
        FROM inside i JOIN towns t ON ST_Within(i.geom, t.geom)
       GROUP BY i.id
    )
    SELECT i.id, i.name, i.lat, i.lng, i.confidence, i.basic_category, i.cat,
           i.operating_status, i.brand, i.district, town.town, town.town_key
      FROM inside i LEFT JOIN town USING (id)`)
  ).getRowObjectsJson() as unknown as Row[];
  const simplified = (tol: number, col = 'geom') =>
    `ST_AsGeoJSON(ST_SimplifyPreserveTopology(${col}, ${tol}))`;
  const areas = [
    ...((
      await c.runAndReadAll(
        `SELECT key, name, name AS district, 'district' AS kind, ${simplified(0.002)} AS geojson FROM districts`,
      )
    ).getRowObjectsJson() as unknown as AreaRaw[]),
    ...((
      await c.runAndReadAll(`
      SELECT t.key, t.name, d.name AS district, 'town' AS kind, ${simplified(0.0003, 't.geom')} AS geojson
        FROM towns t JOIN districts d ON ST_Within(ST_PointOnSurface(t.geom), d.geom)`)
    ).getRowObjectsJson() as unknown as AreaRaw[]),
  ];
  mkdirSync(join('data', 'raw'), { recursive: true });
  writeFileSync(CACHE, JSON.stringify({ places, areas }));
  return { places, areas };
}

/** Middle of an outline's bounding box (good enough to tell which city an area is in). */
function roughCenter(geojson: string): { lat: number; lng: number } {
  const nums = (geojson.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const xs = nums.filter((_, i) => i % 2 === 0);
  const ys = nums.filter((_, i) => i % 2 === 1);
  return {
    lng: (Math.min(...xs) + Math.max(...xs)) / 2,
    lat: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

type AreaRow = { slug: string; name: string; kind: string; city: string; geojson: string };

/** District areas everywhere; town areas only where we import places (keeps the DB small). */
function areaRows(raw: AreaRaw[], usedTowns: Set<string>): AreaRow[] {
  const seen = new Set<string>();
  const out: AreaRow[] = [];
  for (const a of raw) {
    if (a.kind === 'town' && !usedTowns.has(a.key)) continue;
    const district = districtName(a.district);
    // Mumbai's own districts and neighbourhoods were imported earlier (seed:osm / seed:overture).
    if (district === 'Mumbai') continue;
    const name = a.name.trim().slice(0, 80);
    if (!slugify(name)) continue;
    const base =
      a.kind === 'district'
        ? `${PRESET.prefix}-district-${slugify(district)}`
        : `${PRESET.prefix}-${slugify(district)}-${slugify(name)}`;
    let slug = base;
    for (let i = 2; seen.has(slug); i++) slug = `${base}-${i}`;
    seen.add(slug);
    out.push({
      slug,
      name:
        a.kind === 'district'
          ? `${district} district`
          : name === district
            ? name
            : `${name}, ${district}`,
      kind: 'region',
      city: PRESET.areaCity({ district, name, kind: a.kind, center: roughCenter(a.geojson) }),
      geojson: a.geojson,
    });
  }
  return out;
}

const toPayload = (r: ImportRow) => {
  const { confidence, ...rest } = r;
  void confidence;
  return rest;
};
const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;
const chunks = <T>(xs: T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

async function main() {
  console.log(`1/3 Fetching ${PRESET.label} from Overture`);
  const { places, areas } = await fetchAll();
  const brands = JSON.parse(readFileSync(join('data', 'brands.json'), 'utf8')) as BrandDef[];

  const usedTowns = new Set<string>();
  const mapped: ImportRow[] = [];
  for (const p of places) {
    const r = toImportRow(p, brands);
    if (!r || r.type === 'attraction') continue; // food places only
    mapped.push({ ...r, city: PRESET.cityFor({ ...r, district: p.district, town: p.town }) });
    if (p.town_key) usedTowns.add(p.town_key);
  }
  const rows = dedupeRows(mapped);
  const regionAreas = areaRows(areas, usedTowns);

  const byCity = new Map<string, number>();
  const byType = new Map<string, number>();
  for (const r of rows) {
    byCity.set(r.city ?? '-', (byCity.get(r.city ?? '-') ?? 0) + 1);
    byType.set(r.type, (byType.get(r.type) ?? 0) + 1);
  }
  console.log(
    `  ${places.length} candidates -> ${mapped.length} open food places -> ${rows.length} after dedupe`,
  );
  console.log(`  by type: ${[...byType].map(([k, n]) => `${k} ${n}`).join(', ')}`);
  console.log(
    `  by city: ${[...byCity]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}`,
  );
  console.log(`  areas: ${regionAreas.length} (districts + towns with places)`);
  if (DRY_RUN) return;

  if (SQL_DIR) {
    console.log('2/3 Writing SQL batches');
    mkdirSync(SQL_DIR, { recursive: true });
    const aParts = chunks(regionAreas, 150);
    const pParts = chunks(rows, 2000); // the SQL editor rejects queries over ~1 MB
    const total = aParts.length + pParts.length;
    let n = 0;
    const write = (body: string, what: string) => {
      n += 1;
      const file = join(
        SQL_DIR,
        `${presetName}-${String(n).padStart(3, '0')}-of-${String(total).padStart(3, '0')}.sql`,
      );
      writeFileSync(
        file,
        `-- SKOOP: ${PRESET.label} ${what}, batch ${n}/${total}. Run in order (areas first). Idempotent.\n${body}\n`,
        'utf8',
      );
    };
    for (const part of aParts)
      write(
        `select public.admin_import_areas(${sqlString(JSON.stringify(part))}::jsonb);`,
        'areas',
      );
    for (const part of pParts)
      write(
        `select * from public.admin_import_overture(${sqlString(JSON.stringify(part.map(toPayload)))}::jsonb);`,
        'places',
      );
    console.log(`  wrote ${total} files to ${SQL_DIR}`);
    return;
  }

  console.log('2/3 Importing');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY');
  console.log(`  target: ${new URL(url).host}`);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const part of chunks(regionAreas, 150)) {
    const { error } = await db.rpc('admin_import_areas', { p_rows: part });
    if (error) throw new Error(`areas: ${error.message}`);
  }
  let inserted = 0;
  let linked = 0;
  let skipped = 0;
  const parts = chunks(rows, 1000);
  for (const [i, part] of parts.entries()) {
    const { data, error } = await db.rpc('admin_import_overture', {
      p_rows: part.map(toPayload),
    });
    if (error) throw new Error(`places batch ${i + 1}: ${error.message}`);
    const r = (data as { inserted: number; linked: number; skipped: number }[] | null)?.[0];
    inserted += r?.inserted ?? 0;
    linked += r?.linked ?? 0;
    skipped += r?.skipped ?? 0;
    if ((i + 1) % 10 === 0) console.log(`  ${i + 1}/${parts.length} batches`);
  }
  console.log(
    `3/3 Done: inserted ${inserted}, linked to existing ${linked}, already there ${skipped}`,
  );
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
