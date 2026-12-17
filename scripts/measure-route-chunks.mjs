#!/usr/bin/env node
/**
 * Startup and route JS sizes from a production build: the measurement behind the bundle rules in
 * docs/CALENDAR_IMPLEMENTATION_PLAN.md §5.
 *
 *   ANALYZE=1 pnpm run build:bundle            writes dist/ and dist/stats.json
 *   pnpm measure:routes [distDir] [Chunk ...]  report (defaults: dist, the calendar routes)
 *   pnpm measure:routes --self-test            assert the graph walk still works
 *
 * Sizes are gzip (level 9) per file, summed. A chunk's "beyond entry" size is its static import
 * closure minus the entry's closure: what visiting it adds once the app has started. Static edges
 * are `import … from "./x.js"`, `import "./x.js"` and `export … from "./x.js"`; `import("./x.js")`
 * is lazy and not followed. Calendar code is located through dist/stats.json (module → chunk).
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const DEFAULT_CHUNKS = [
  'Calendar', 'MeetingsMain', 'EntityDetailPage', 'ContactMainToggle', 'ShowEmployeeDetailsToggle',
  'PersonalAttendanceView', 'EmployeesAttendanceView', 'Approvals',
  'CustomCalendar', 'MeetingsList', 'ApplyLeave', 'EmployeeAttendanceCalendar',
]
const CALENDAR_MODULE = /\/(@fullcalendar\/[^/]+|@full-ui\/headless-calendar|temporal-polyfill)\//
const STATIC_IMPORT = /\b(?:import|export)\s*(?:[\w$*{}\s,]*?\bfrom\s*)?["']\.\/([^"']+\.js)["']/g

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1]
const fileOf = (url) => url.split('/').pop()

export function measure(dist, names = DEFAULT_CHUNKS) {
  const assets = join(dist, 'assets')
  const src = new Map(readdirSync(assets).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(join(assets, f))]))
  const gz = new Map()
  const bytes = (f) => gz.get(f) ?? gz.set(f, gzipSync(src.get(f), { level: 9 }).length).get(f)
  const kb = (files) => Math.round([...files].reduce((n, f) => n + bytes(f), 0) / 102.4) / 10
  const edges = (f) => [...src.get(f).toString('utf8').matchAll(STATIC_IMPORT)].map((m) => m[1]).filter((d) => src.has(d))
  const closure = (roots) => {
    const seen = new Set()
    const stack = [...roots]
    while (stack.length) {
      const f = stack.pop()
      if (!seen.has(f)) { seen.add(f); stack.push(...edges(f)) }
    }
    return seen
  }

  const html = readFileSync(join(dist, 'index.html'), 'utf8')
  const tags = (name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? []
  const entries = tags('script').filter((t) => attr(t, 'type') === 'module' && attr(t, 'src')).map((t) => fileOf(attr(t, 'src')))
  const preloads = tags('link').filter((t) => attr(t, 'rel') === 'modulepreload').map((t) => fileOf(attr(t, 'href')))
  const entry = closure(entries)

  const statsPath = join(dist, 'stats.json')
  const calendarFiles = existsSync(statsPath)
    ? [...new Set(Object.values(JSON.parse(readFileSync(statsPath, 'utf8')).nodeMetas)
        .filter((meta) => CALENDAR_MODULE.test(meta.id))
        .flatMap((meta) => Object.keys(meta.moduleParts).map(fileOf)))].filter((f) => src.has(f)).sort()
    : null
  const staticImporters = (f) => [...src.keys()].filter((g) => edges(g).includes(f)).length

  return {
    entry: { files: entry.size, kb: kb(entry) },
    preloads: preloads.length,
    calendar: calendarFiles?.map((file) => ({
      file, kb: kb([file]), inEntry: entry.has(file), preloaded: preloads.includes(file), staticImporters: staticImporters(file),
    })) ?? null,
    chunks: names.map((name) => ({
      name,
      // Output names are `[name]-[hash].js`, and the 8-character hash may itself contain `-`.
      matches: [...src.keys()].filter((f) => f.startsWith(`${name}-`) && /^[\w-]{8}\.js$/.test(f.slice(name.length + 1))).map((file) => {
        const beyond = [...closure([file])].filter((f) => !entry.has(f))
        return { file, ownKb: kb([file]), beyondEntryKb: kb(beyond), beyondEntryFiles: beyond.sort() }
      }),
    })),
  }
}

function print(r) {
  console.log(`Entry static closure: ${r.entry.files} files, ${r.entry.kb} KB gzip · index.html modulepreloads: ${r.preloads}`)
  if (!r.calendar) console.log('Calendar code: dist/stats.json missing (build with ANALYZE=1)')
  else for (const c of r.calendar) {
    console.log(`Calendar code in ${c.file}: ${c.kb} KB gzip · in entry closure: ${c.inEntry ? 'YES' : 'no'} · preloaded: ${c.preloaded ? 'YES' : 'no'} · static importers: ${c.staticImporters}`)
  }
  for (const { name, matches } of r.chunks) {
    if (!matches.length) console.log(`${name}: no chunk of its own`)
    for (const m of matches) console.log(`${name} (${m.file}): own ${m.ownKb} KB · beyond entry ${m.beyondEntryKb} KB gzip`)
  }
}

function selfTest() {
  const dist = mkdtempSync(join(tmpdir(), 'measure-routes-'))
  try {
    mkdirSync(join(dist, 'assets'))
    writeFileSync(join(dist, 'index.html'),
      '<script type="module" crossorigin src="/assets/index-AAAAAAAA.js"></script><link rel="modulepreload" crossorigin href="/assets/vendor-calendar-BBBBBBBB.js">')
    const files = {
      'index-AAAAAAAA.js': 'import{a as b}from"./vendor-calendar-BBBBBBBB.js";const l=()=>import("./Calendar-CC-CCCCC.js");',
      'vendor-calendar-BBBBBBBB.js': 'export const a=1;',
      'Calendar-CC-CCCCC.js': 'import"./vendor-calendar-BBBBBBBB.js";import{s}from"./shared-DDDDDDDD.js";export{o}from"./own-EEEEEEEE.js";',
      'shared-DDDDDDDD.js': 'export const s=1;',
      'own-EEEEEEEE.js': 'export const o=1;',
      'CalendarConfigure-FFFFFFFF.js': 'export const c=1;',
    }
    for (const [name, body] of Object.entries(files)) writeFileSync(join(dist, 'assets', name), body)
    writeFileSync(join(dist, 'stats.json'), JSON.stringify({ nodeMetas: {
      m1: { id: '/node_modules/@fullcalendar/core/index.js', moduleParts: { 'assets/vendor-calendar-BBBBBBBB.js': 'p1' } },
      m2: { id: '/src/app/pages/employee/calendar/Calendar.tsx', moduleParts: { 'assets/Calendar-CC-CCCCC.js': 'p2' } },
    } }))

    const r = measure(dist, ['Calendar', 'Missing'])
    assert.equal(r.entry.files, 2, 'entry closure follows static imports, not import()')
    assert.equal(r.preloads, 1)
    assert.deepEqual(r.calendar.map((c) => [c.file, c.inEntry, c.preloaded, c.staticImporters]), [['vendor-calendar-BBBBBBBB.js', true, true, 2]])
    assert.deepEqual(r.chunks[0].matches.map((m) => m.file), ['Calendar-CC-CCCCC.js'], 'a hash with "-" matches; CalendarConfigure does not')
    assert.deepEqual(r.chunks[0].matches[0].beyondEntryFiles, ['Calendar-CC-CCCCC.js', 'own-EEEEEEEE.js', 'shared-DDDDDDDD.js'], 'entry files are not counted again')
    assert.deepEqual(r.chunks[1].matches, [])
    console.log('measure-route-chunks self-test: all assertions passed')
  } finally {
    rmSync(dist, { recursive: true, force: true })
  }
}

const args = process.argv.slice(2)
if (args.includes('--self-test')) selfTest()
else {
  const [dist = 'dist', ...names] = args
  print(measure(dist, names.length ? names : DEFAULT_CHUNKS))
}
