#!/usr/bin/env node
/**
 * Shrinks the product photos already in Supabase. Runs on a Mac.
 *
 *   node scripts/shrink-photos.mjs                    try it: changes nothing online
 *   node scripts/shrink-photos.mjs --apply --limit 5  really do 5 photos
 *   node scripts/shrink-photos.mjs --apply            really do all of them
 *   node scripts/shrink-photos.mjs --undo             point products at the old photos again
 *   node scripts/shrink-photos.mjs --delete-old          list the old photos that can go
 *   node scripts/shrink-photos.mjs --delete-old --apply  delete them for good (--limit works too)
 *
 * Needs the Supabase CLI, signed in (`supabase login`). The originals are kept
 * in ~/BMart-photo-backup, and stay in Supabase too: each small photo is
 * uploaded under a new name and only the product's link is changed. After
 * `--delete-old --apply` the backup folder holds the only originals, and
 * `--undo` skips those photos.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import {
  mkdir,
  readFile,
  rename,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs, promisify } from "node:util";

const run = promisify(execFile);

const PROJECT = "kxoqjrcymnxaizrpsaox";
const BUCKET = "/product_images/";
/** Keep in step with `src/helper/shrinkPhoto.ts`. */
const MAX_SIZE = 1600;
const QUALITY = 80;
const SUFFIX = `-${MAX_SIZE}.jpg`;
const BACKUP = join(homedir(), "BMart-photo-backup");
const LOG = join(BACKUP, "changes.json");
const LOCAL_CLI = join(homedir(), ".supabase-cli/node_modules/.bin/supabase");
const CLI = existsSync(LOCAL_CLI) ? LOCAL_CLI : "supabase";

const { values: args } = parseArgs({
  options: {
    apply: { type: "boolean", default: false },
    undo: { type: "boolean", default: false },
    "delete-old": { type: "boolean", default: false },
    limit: { type: "string" },
  },
});
const limit = args.limit === undefined ? Infinity : Number(args.limit);
if (!(limit > 0)) throw new Error("--limit must be a number above 0");
if (args.undo && (args.apply || args["delete-old"]))
  throw new Error("Use --undo on its own");

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const text = (value) => `'${value.replaceAll("'", "''")}'`;
const pathOf = (url) => decodeURIComponent(url.split(BUCKET)[1].split("?")[0]);

const query = async (sql, flag) => {
  const { stdout } = await run(
    CLI,
    [
      "db",
      "query",
      `--remote=${PROJECT}`,
      flag,
      "--output-format",
      "json",
      sql,
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  return stdout;
};

const linkedPhotos = async () => {
  const output = await query(
    `select image as url from public.products where image like '%${BUCKET}%'
     union
     select e->>'image' from public.products, unnest(extra_attachments) e
     where e->>'image' like '%${BUCKET}%'
     order by 1`,
    "--read-only",
  );
  const { rows } = JSON.parse(output.slice(output.indexOf("{")));
  return rows.map((row) => row.url);
};

/** Every file in the bucket, with its size. */
const storedPhotos = async () => {
  const output = await query(
    `select name, (metadata->>'size')::bigint as size from storage.objects
     where bucket_id = 'product_images'`,
    "--read-only",
  );
  const { rows } = JSON.parse(output.slice(output.indexOf("{")));
  return new Map(rows.map((row) => [row.name, Number(row.size)]));
};

/**
 * Swaps links in one transaction. The app lists products by `updated_at` and
 * also uses it to notice changes. So the trigger that sets it to now is off
 * meanwhile, and it moves by 1 ms: phones see the change, the order stays.
 */
export const linkSql = (pairs) => {
  const values = pairs.map(([a, b]) => `(${text(a)}, ${text(b)})`).join(",");
  return `begin;
    create temp table link (old text primary key, new text) on commit drop;
    insert into link values ${values};
    alter table public.products disable trigger handle_created_at;
    update public.products p set
      image = coalesce((select new from link where old = p.image), p.image),
      extra_attachments = case when p.extra_attachments = '{}' then '{}' else (
        select array_agg(
          case when link.new is null then e
               else jsonb_set(e, '{image}', to_jsonb(link.new)) end
          order by place)
        from unnest(p.extra_attachments) with ordinality as t(e, place)
        left join link on link.old = e->>'image') end,
      updated_at = p.updated_at + interval '1 millisecond'
    where p.image in (select old from link) or exists (
      select 1 from unnest(p.extra_attachments) e
      join link on link.old = e->>'image');
    alter table public.products enable trigger handle_created_at;
    commit;`;
};

const changeLinks = async (pairs) => {
  if (pairs.length) await query(linkSql(pairs), "--yes");
};

/** The CLI prints its errors as JSON on stdout. */
const reason = (e) =>
  e.stdout?.match(/"message":"((?:[^"\\]|\\.)*)"/)?.[1] ||
  e.stderr ||
  e.message;

const readLog = async () =>
  existsSync(LOG) ? JSON.parse(await readFile(LOG, "utf8")) : {};

/** Runs `job` for every item, a few at a time. */
const each = async (items, parallel, job) => {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < items.length) {
      await job(items[next++]);
      process.stdout.write(`\r  ${++done} of ${items.length}`);
    }
  };
  await Promise.all(Array.from({ length: parallel }, worker));
  if (items.length) process.stdout.write("\n");
};

const undo = async () => {
  const linked = new Set(await linkedPhotos());
  const stored = await storedPhotos();
  const small = Object.entries(await readLog()).filter(([, url]) =>
    linked.has(url),
  );
  const pairs = small
    .filter(([original]) => stored.has(pathOf(original)))
    .map(([original, url]) => [url, original]);
  await changeLinks(pairs);
  console.log(`${pairs.length} photos point at their originals again.`);
  if (small.length > pairs.length)
    console.log(
      `${small.length - pairs.length} stay small: their originals are only in ${BACKUP}/original now.`,
    );
};

/**
 * The originals that can go: this script replaced them, no product uses them,
 * the small copy is in Supabase and the backup on this Mac is complete.
 */
export const oldPhotos = async (log, linked, stored, backupSize) => {
  const used = new Set(linked.map(pathOf));
  const old = [];
  const kept = [];
  for (const [original, small] of Object.entries(log)) {
    const path = pathOf(original);
    const size = stored.get(path);
    if (size === undefined) continue; // deleted already
    if (used.has(path)) kept.push(`${path}: a product still uses it`);
    else if (!stored.has(pathOf(small)))
      kept.push(`${path}: its small copy is not in Supabase`);
    else if ((await backupSize(path)) !== size)
      kept.push(`${path}: the backup on this Mac is missing or different`);
    else old.push({ path, size });
  }
  return { old, kept };
};

const deleteOld = async () => {
  const backupSize = (path) =>
    stat(join(BACKUP, "original", path)).then(
      (file) => file.size,
      () => undefined,
    );
  const find = async () =>
    oldPhotos(
      await readLog(),
      await linkedPhotos(),
      await storedPhotos(),
      backupSize,
    );

  const { old, kept } = await find();
  const todo = old.slice(0, limit);
  const size = todo.reduce((total, photo) => total + photo.size, 0);
  for (const photo of todo) console.log(`  ${photo.path}  ${mb(photo.size)}`);
  console.log(`\n${todo.length} old photos can go: ${mb(size)}`);
  if (kept.length)
    console.log(`${kept.length} are kept:\n  ${kept.join("\n  ")}`);
  if (!args.apply) {
    console.log("\nNothing was deleted. Add --apply to delete them for good.");
    return;
  }

  for (let i = 0; i < todo.length; i += 20) {
    const files = todo.slice(i, i + 20);
    await run(CLI, [
      ...["--yes", "--experimental", "storage", "rm"],
      ...files.map((photo) => `ss://${BUCKET}${photo.path}`),
      `--remote=${PROJECT}`,
    ]).catch((e) => {
      throw new Error(`Stopped, run it again to go on: ${reason(e)}`);
    });
  }
  const stored = await storedPhotos();
  const left = todo.filter((photo) => stored.has(photo.path)).length;
  console.log(`Deleted ${todo.length - left} photos, ${left} are still there.`);
  if (left) process.exitCode = 1;
};

const shrink = async (url) => {
  const path = pathOf(url);
  const original = join(BACKUP, "original", path);
  const small = join(BACKUP, "small", path.replace(/\.\w+$/, "") + SUFFIX);

  // The random part gets past the CDN, which may still hold a replaced photo.
  const fresh = `${url}${url.includes("?") ? "&" : "?"}fresh=${Date.now()}`;
  const head = await fetch(fresh, { method: "HEAD" });
  if (!head.ok) throw new Error(`not in Supabase (${head.status})`);
  const changed = Math.floor(Date.parse(head.headers.get("last-modified")));
  if (!(changed > 0)) throw new Error("no date on the photo");

  // Downloaded again if it was replaced since the last run.
  const saved = existsSync(original) ? (await stat(original)).mtimeMs : 0;
  if (Math.floor(saved / 1000) !== changed / 1000) {
    const response = await fetch(fresh);
    if (!response.ok) throw new Error(`download failed (${response.status})`);
    await mkdir(dirname(original), { recursive: true });
    const part = `${original}.part`;
    await writeFile(part, Buffer.from(await response.arrayBuffer()));
    await utimes(part, new Date(changed), new Date(changed));
    await rename(part, original);
  }

  const { stdout } = await run("sips", [
    "-g",
    "pixelWidth",
    "-g",
    "pixelHeight",
    original,
  ]);
  const longest = Math.max(
    ...[...stdout.matchAll(/pixel\w+: (\d+)/g)].map((m) => +m[1]),
  );
  if (!(longest > 0)) throw new Error("not a photo");

  await mkdir(dirname(small), { recursive: true });
  // `-Z` would also enlarge, so it is only used on photos that are too big.
  const resize = longest > MAX_SIZE ? ["-Z", `${MAX_SIZE}`] : [];
  await run("sips", [
    ...resize,
    "-s",
    "format",
    "jpeg",
    "-s",
    "formatOptions",
    `${QUALITY}`,
    original,
    "--out",
    small,
  ]);

  return {
    url,
    small,
    // The date keeps the names of two versions of a photo apart.
    newPath: `${path.replace(/\.\w+$/, "")}-${(changed / 1000).toString(36)}${SUFFIX}`,
    before: (await stat(original)).size,
    after: (await stat(small)).size,
  };
};

const main = async () => {
  await mkdir(BACKUP, { recursive: true });
  if (args.undo) return undo();
  if (args["delete-old"]) return deleteOld();

  const all = await linkedPhotos();
  const todo = all
    .filter((url) => !pathOf(url).endsWith(SUFFIX))
    .slice(0, limit);
  console.log(`${all.length} photos in use, looking at ${todo.length}.`);

  const failed = [];
  const attempt = (job) => async (item) => {
    try {
      await job(item);
    } catch (e) {
      failed.push(`${item.url ?? item}: ${reason(e)}`);
    }
  };

  console.log(`\nSaving originals to ${BACKUP} and making small copies`);
  const results = [];
  await each(
    todo,
    6,
    attempt(async (url) => results.push(await shrink(url))),
  );

  // Not worth a new file for less than 10%.
  const better = results.filter((r) => r.after < r.before * 0.9);
  const sum = (list, key) => list.reduce((total, r) => total + r[key], 0);
  console.log(
    `  ${better.length} get smaller: ${mb(sum(better, "before"))} -> ${mb(sum(better, "after"))}`,
  );
  console.log(
    `  ${results.length - better.length} are small already and stay as they are`,
  );

  if (args.apply && better.length) {
    console.log("\nUploading");
    const uploaded = [];
    await each(
      better,
      4,
      attempt(async (photo) => {
        const newUrl =
          photo.url.split(BUCKET)[0] + BUCKET + encodeURI(photo.newPath);
        const isOnline = async () => {
          const { ok, headers } = await fetch(`${newUrl}?fresh=${Date.now()}`, {
            method: "HEAD",
          });
          return ok && +headers.get("content-length") === photo.after;
        };
        // Already there if an earlier run stopped half way or was undone.
        if (!(await isOnline())) {
          // `--yes` because the CLI can't ask from here; `--apply` was the yes.
          await run(CLI, [
            ...[
              "--yes",
              "--experimental",
              "storage",
              "cp",
              photo.small,
              `ss://${BUCKET}${photo.newPath}`,
            ],
            ...[`--remote=${PROJECT}`, "--content-type", "image/jpeg"],
            ...["--cache-control", "max-age=31536000"],
          ]);
          if (!(await isOnline())) {
            throw new Error("the uploaded photo could not be opened");
          }
        }
        uploaded.push([photo.url, newUrl]);
      }),
    );
    // Saved before the links change, so that --undo always works.
    await writeFile(
      LOG,
      JSON.stringify(
        { ...(await readLog()), ...Object.fromEntries(uploaded) },
        null,
        2,
      ),
    );
    await changeLinks(uploaded);
    const now = new Set(await linkedPhotos());
    console.log(
      `  ${uploaded.filter(([, url]) => now.has(url)).length} products' photos now use the small copy`,
    );
  }

  if (failed.length) {
    console.log(
      `\n${failed.length} failed and were left alone:\n  ${failed.join("\n  ")}`,
    );
    process.exitCode = 1;
  }
  if (!args.apply)
    console.log(
      "\nThis was a try-out. Nothing online changed. Add --apply to do it.",
    );
};

if (import.meta.main) await main();
