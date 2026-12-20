#!/usr/bin/env node
/**
 * register_portrait.mjs — 單張頭像原子入庫。
 *
 *   node scripts/register_portrait.mjs --era <era> --id <id> --pack <Pack.ts> --basis <出處>
 *       [--license <授權>] [--attribution <署名>]
 *   node scripts/register_portrait.mjs --selftest
 *   node scripts/register_portrait.mjs --verify --country=<國>
 *
 * 入庫順序：確認 1024×1024 JPEG → 只產該張 80／192 縮圖 → 在 id 的 22 行視窗內
 * 寫入 portrait 與 portrait_note → 插入 manifest 並重算 count → 需要署名時重寫
 * credits.json。任一步失敗就把動過的檔案回滾。
 *
 * --verify 唯讀：該國每個有 chosen 的人物都要有庫圖、兩級縮圖、manifest 列與
 * pack 掛載。倉外原圖目錄存在時，庫圖 md5 必須不同於該目錄裡的原圖；目錄不存在
 * （例如 CI runner）時只略過這項倉外 md5 核對，庫內條件仍全部要過。
 * 倉外目錄可用 HF_PORTRAIT_REF_DIR 覆寫，預設 ~/.historyfirst-portrait-refs。
 */
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { attributionOk, basisCreditIssue, licenseCheck } from './portrait_license.mjs'

const ROOT = join(import.meta.dirname, '..')

function repoRoot() {
  const override = String(process.env.HF_PORTRAIT_ROOT ?? '').trim()
  return override || ROOT
}

function refsRoot() {
  const override = String(process.env.HF_PORTRAIT_REF_DIR ?? '').trim()
  return override || join(homedir(), '.historyfirst-portrait-refs')
}

/** 四國盤點用到的時代槽。與 audit-portraits.mjs 的 ERA_FILES 對應。 */
const PACK_BY_ERA = {
  koancient: 'src/countries/korea/koancientPack.ts',
  kogoryeo: 'src/countries/korea/kogoryeoPack.ts',
  kojoseon: 'src/countries/korea/kojoseonPack.ts',
  komodern: 'src/countries/korea/komodernPack.ts',
  thsukhothai: 'src/countries/thailand/thsukhothaiPack.ts',
  thayutthaya: 'src/countries/thailand/thayutthayaPack.ts',
  thchakri: 'src/countries/thailand/thchakriPack.ts',
  thmodern: 'src/countries/thailand/thmodernPack.ts',
  vnnorth: 'src/countries/vietnam/vnnorthPack.ts',
  vndynasty: 'src/countries/vietnam/vndynastyPack.ts',
  vnnguyen: 'src/countries/vietnam/vnnguyenPack.ts',
  vnmodern: 'src/countries/vietnam/vnmodernPack.ts',
  mymalacca: 'src/countries/malaysia/mymalaccaPack.ts',
  mycolonial: 'src/countries/malaysia/mycolonialPack.ts',
  mymerdeka: 'src/countries/malaysia/mymerdekaPack.ts',
  mymodern: 'src/countries/malaysia/mymodernPack.ts',
}

function argValue(name) {
  const flag = `--${name}`
  for (let i = 2; i < process.argv.length; i++) {
    const token = process.argv[i]
    if (token === flag) return process.argv[i + 1]
    if (token.startsWith(flag + '=')) return token.slice(flag.length + 1)
  }
  return undefined
}

function hasFlag(name) {
  const flag = `--${name}`
  return process.argv.slice(2).some((token) => token === flag || token.startsWith(flag + '='))
}

function escapeRe(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function tsString(value) {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n')}'`
}

function jpegSize(file) {
  const buf = readFileSync(file)
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) {
      i++
      continue
    }
    const marker = buf[i + 1]
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)]
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2
      continue
    }
    const size = buf.readUInt16BE(i + 2)
    if (size < 2) return null
    i += 2 + size
  }
  return null
}

function md5File(file) {
  return createHash('md5').update(readFileSync(file)).digest('hex')
}

function absPath(root, rel) {
  return isAbsolute(rel) ? rel : join(root, rel)
}

function idLineIndex(lines, id) {
  const re = new RegExp(`\\bid:\\s*['"]${escapeRe(id)}['"]`)
  const hits = []
  lines.forEach((line, index) => {
    if (re.test(line)) hits.push(index)
  })
  return hits
}

function packWired(text, id, portraitPath) {
  const lines = text.split('\n')
  const at = lines.findIndex((line) => line.includes(portraitPath))
  if (at < 0) return false
  const window = lines.slice(Math.max(0, at - 22), at + 3).join('\n')
  return new RegExp(`\\bid:\\s*['"]${escapeRe(id)}['"]`).test(window)
}

function writeThumbs(src, dest80, dest192) {
  mkdirSync(dirname(dest80), { recursive: true })
  const code = `
from PIL import Image
import sys
src, a, b = sys.argv[1:4]
im = Image.open(src).convert("RGB")
for width, dest in ((80, a), (192, b)):
    im.resize((width, width), Image.Resampling.LANCZOS).save(dest, "JPEG", quality=80)
`
  const result = spawnSync('python3', ['-c', code, src, dest80, dest192], { encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || '縮圖失敗').trim())
  }
}

function insertPortrait(lines, id, portraitPath, basis) {
  const hits = idLineIndex(lines, id)
  if (hits.length !== 1) {
    throw new Error(hits.length ? `id ${id} 出現 ${hits.length} 次` : `找不到 id ${id}`)
  }
  const idAt = hits[0]
  const nameRe = /\bname:\s*['"]([^'"]+)['"]/
  const sameLine = nameRe.test(lines[idAt])
  let nameAt = idAt
  if (!sameLine) {
    nameAt = -1
    for (let i = idAt; i < Math.min(lines.length, idAt + 22); i++) {
      if (i > idAt && /^\s*(?:id:|\{|\})/.test(lines[i]) && /\bid:\s*['"]/.test(lines[i])) break
      if (nameRe.test(lines[i])) {
        nameAt = i
        break
      }
    }
  }
  if (nameAt < 0) throw new Error(`找不到 ${id} 的 name`)
  const name = nameRe.exec(lines[nameAt])[1]
  const portraitField = `portrait: ${tsString(portraitPath)}`
  const noteField = `portrait_note: ${tsString(basis)}`
  if (sameLine) {
    if (lines[idAt].includes(portraitPath)) throw new Error(`${id} 已經掛載`)
    lines[idAt] = lines[idAt].replace(nameRe, (match) => `${match}, ${portraitField}, ${noteField}`)
    return { lines, name }
  }
  const block = lines.slice(idAt, Math.min(lines.length, idAt + 22)).join('\n')
  if (block.includes(portraitPath)) throw new Error(`${id} 已經掛載`)
  const indent = lines[nameAt].match(/^\s*/)[0]
  lines.splice(nameAt + 1, 0, `${indent}${portraitField},`, `${indent}${noteField},`)
  return { lines, name }
}

function manifestRow(era, id, name, basis, license, attribution) {
  const row = {
    era,
    id,
    name,
    file: `${era}/${id}.jpg`,
    basis,
  }
  if (license) row.license = license
  if (attribution) row.attribution = attribution
  return row
}

function insertManifest(text, row) {
  const data = JSON.parse(text)
  const portraits = data.portraits ?? []
  if (portraits.some((item) => item.era === row.era && item.id === row.id)) {
    throw new Error(`manifest 已有 ${row.era}/${row.id}`)
  }
  const key = (item) => `${item.era}\0${item.id}`
  const wanted = key(row)
  let index = portraits.findIndex((item) => key(item) > wanted)
  if (index < 0) index = portraits.length
  portraits.splice(index, 0, row)
  data.portraits = portraits
  data.count = portraits.length
  return JSON.stringify(data, null, 2) + '\n'
}

/**
 * @param {{
 *   root?: string,
 *   era: string,
 *   id: string,
 *   pack: string,
 *   basis: string,
 *   license?: string,
 *   attribution?: string,
 *   skipGates?: boolean,
 *   skipManifest?: boolean,
 * }} opts
 */
export function registerPortrait(opts) {
  const root = opts.root ?? ROOT
  const { era, id, basis } = opts
  if (!/^[a-z0-9-]+$/.test(era || '') || !/^[a-z0-9-]+$/.test(id || '')) {
    throw new Error('era 與 id 只可使用小寫英數與連字號')
  }
  if (!opts.pack) throw new Error('缺少 --pack')
  if (!String(basis ?? '').trim() || String(basis).trim().length < 6) {
    throw new Error('basis 不可空，且不得少於 6 字')
  }
  const license = String(opts.license ?? '').trim()
  const attribution = String(opts.attribution ?? '').trim()
  if (license) {
    const verdict = licenseCheck(license)
    if (!verdict.ok) throw new Error(verdict.why)
    if (verdict.requiresAttribution) {
      if (!attributionOk(attribution)) throw new Error('CC BY／CC BY-SA 要有作者與來源網址')
      const shown = basisCreditIssue({ attribution, basis })
      if (shown) throw new Error(shown)
    }
  }

  const portraitPath = `/portraits/${era}/${id}.jpg`
  const imageRel = `public/portraits/${era}/${id}.jpg`
  const imagePath = join(root, imageRel)
  if (!existsSync(imagePath)) throw new Error(`缺圖：${imageRel}`)
  const size = jpegSize(imagePath)
  if (!size || size[0] !== 1024 || size[1] !== 1024) {
    throw new Error(`錯尺寸：${size ? size.join('x') : '非 JPEG'}，期望 1024x1024`)
  }

  const packPath = absPath(root, opts.pack)
  if (!existsSync(packPath)) throw new Error(`找不到 pack：${opts.pack}`)
  const manifestPath = join(root, 'public', 'portraits', 'manifest.json')
  if (!existsSync(manifestPath)) throw new Error('找不到 manifest.json')
  const creditsPath = join(root, 'public', 'portraits', 'credits.json')
  const thumb80 = join(root, 'public', 'portraits', '_thumb', era, `${id}-80.jpg`)
  const thumb192 = join(root, 'public', 'portraits', '_thumb', era, `${id}-192.jpg`)

  const packLines = readFileSync(packPath, 'utf8').split('\n')
  const drafted = insertPortrait(packLines, id, portraitPath, basis)
  const manifestText = insertManifest(
    readFileSync(manifestPath, 'utf8'),
    manifestRow(era, id, drafted.name, basis, license, attribution),
  )
  const needsCredits = license && licenseCheck(license).requiresAttribution

  const backups = new Map()
  const remember = (file) => {
    if (!backups.has(file)) backups.set(file, existsSync(file) ? readFileSync(file) : null)
  }
  const rollback = () => {
    for (const [file, buf] of backups) {
      if (buf === null) {
        if (existsSync(file)) unlinkSync(file)
      } else {
        writeFileSync(file, buf)
      }
    }
  }

  try {
    remember(thumb80)
    remember(thumb192)
    remember(packPath)
    remember(manifestPath)
    if (needsCredits) remember(creditsPath)
    writeThumbs(imagePath, thumb80, thumb192)
    writeFileSync(packPath, drafted.lines.join('\n'))
    if (!opts.skipManifest) writeFileSync(manifestPath, manifestText)
    if (needsCredits && !opts.skipManifest) {
      execFileSync('node', ['scripts/portrait_credits.mjs'], { cwd: root, encoding: 'utf8' })
    }
    const packed = readFileSync(packPath, 'utf8')
    if (!packWired(packed, id, portraitPath)) throw new Error('portrait 不在 id 的 22 行視窗內')
    if (!existsSync(thumb80) || !existsSync(thumb192)) throw new Error('縮圖沒有寫出')
    const saved = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const row = (saved.portraits ?? []).find((item) => item.era === era && item.id === id)
    if (!row) throw new Error('漏 manifest')
    if (saved.count !== saved.portraits.length) throw new Error('manifest count 與筆數不符')
    if (!opts.skipGates) {
      execFileSync('node', ['scripts/audit-portraits.mjs'], { cwd: root, encoding: 'utf8' })
      const packArg = opts.pack.startsWith('/') ? opts.pack : opts.pack
      execFileSync('node', ['scripts/country_check.mjs', packArg, '--no-wiki'], {
        cwd: root,
        encoding: 'utf8',
      })
    }
  } catch (error) {
    rollback()
    throw error
  }
}

function refFile(refs, era, id) {
  const folder = join(refs, era)
  if (!existsSync(folder)) return null
  const hit = readdirSync(folder).find((name) => name.startsWith(`${id}.`))
  return hit ? join(folder, hit) : null
}

function verifyCountry(country) {
  const root = repoRoot()
  const refs = refsRoot()
  const refsPresent = existsSync(refs)
  const reportPath = join(root, 'reports', `portraits-pd-${country}.json`)
  if (!existsSync(reportPath)) throw new Error(`找不到 ${reportPath}`)
  const report = JSON.parse(readFileSync(reportPath, 'utf8'))
  const manifest = JSON.parse(readFileSync(join(root, 'public', 'portraits', 'manifest.json'), 'utf8'))
  const issues = []
  if (!refsPresent) {
    console.log(
      `register_portrait --verify：倉外原圖目錄不存在（${refs}），略過倉外原圖與 md5 核對；仍核對庫圖、縮圖、manifest 與 pack 掛載`,
    )
  }
  for (const person of report.people ?? []) {
    if (!person.chosen) continue
    const { era, id } = person
    const rel = `${era}/${id}.jpg`
    const image = join(root, 'public', 'portraits', rel)
    const where = `${era}:${id}`
    if (!existsSync(image)) {
      issues.push(`${where} 缺庫圖`)
      continue
    }
    for (const width of [80, 192]) {
      const thumb = join(root, 'public', 'portraits', '_thumb', era, `${id}-${width}.jpg`)
      if (!existsSync(thumb)) issues.push(`${where} 缺 ${width} 縮圖`)
    }
    const row = (manifest.portraits ?? []).find((item) => item.era === era && item.id === id)
    if (!row) issues.push(`${where} 未入 manifest`)
    const packRel = PACK_BY_ERA[era]
    if (!packRel) {
      issues.push(`${where} 未知 era`)
    } else {
      const text = readFileSync(join(root, packRel), 'utf8')
      if (!packWired(text, id, `/portraits/${rel}`)) issues.push(`${where} pack 未在 22 行視窗內掛載`)
    }
    if (!refsPresent) continue
    const original = refFile(refs, era, id)
    if (!original) {
      issues.push(`${where} 缺少倉外原圖，無法核對 md5`)
    } else if (md5File(image) === md5File(original)) {
      issues.push(`${where} 庫圖 md5 與 Commons 原圖相同`)
    }
  }
  console.log(`register_portrait --verify ${country} — 問題 ${issues.length} 項`)
  for (const issue of issues) console.log(`  ${issue}`)
  if (issues.length) process.exit(1)
}

function writeJpeg(file, width, height) {
  mkdirSync(dirname(file), { recursive: true })
  const code = `
from PIL import Image
import sys
w, h, dest = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
Image.new("RGB", (w, h), (180, 160, 140)).save(dest, "JPEG", quality=80)
`
  const result = spawnSync('python3', ['-c', code, String(width), String(height), file], {
    encoding: 'utf8',
  })
  if (result.status !== 0) throw new Error((result.stderr || '無法製作測試 JPEG').trim())
}

function digest(root, rels) {
  const out = {}
  for (const rel of rels) {
    const file = join(root, rel)
    out[rel] = existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : null
  }
  return out
}

function selftest() {
  const base = join(tmpdir(), `portrait-reg-${process.pid}`)
  rmSync(base, { recursive: true, force: true })
  let failed = 0
  const check = (label, ok) => {
    if (ok) console.log(`  ${label} — 已回滾`)
    else {
      failed++
      console.error(`  ${label} — 回滾不乾淨`)
    }
  }
  try {
    const cases = [
      {
        label: '缺圖',
        era: 'selftest',
        id: 'missing-image',
        prepare() {},
        skipManifest: false,
      },
      {
        label: '錯尺寸',
        era: 'selftest',
        id: 'bad-size',
        prepare(root, era, id) {
          writeJpeg(join(root, 'public', 'portraits', era, `${id}.jpg`), 32, 32)
        },
        skipManifest: false,
      },
      {
        label: '漏 manifest',
        era: 'selftest',
        id: 'drop-manifest',
        prepare(root, era, id) {
          writeJpeg(join(root, 'public', 'portraits', era, `${id}.jpg`), 1024, 1024)
        },
        skipManifest: true,
      },
    ]
    for (const item of cases) {
      const root = join(base, item.id)
      const packRel = 'src/pack.ts'
      const watched = [
        packRel,
        'public/portraits/manifest.json',
        `public/portraits/${item.era}/${item.id}.jpg`,
        `public/portraits/_thumb/${item.era}/${item.id}-80.jpg`,
        `public/portraits/_thumb/${item.era}/${item.id}-192.jpg`,
      ]
      mkdirSync(join(root, 'src'), { recursive: true })
      mkdirSync(join(root, 'public', 'portraits'), { recursive: true })
      writeFileSync(
        join(root, packRel),
        `export const people = [\n  {\n    id: '${item.id}',\n    name: '測例人物',\n    role: '測試',\n  },\n]\n`,
      )
      writeFileSync(
        join(root, 'public', 'portraits', 'manifest.json'),
        JSON.stringify({ count: 0, portraits: [] }, null, 2) + '\n',
      )
      item.prepare(root, item.era, item.id)
      const before = digest(root, watched)
      let message = ''
      try {
        registerPortrait({
          root,
          era: item.era,
          id: item.id,
          pack: packRel,
          basis: '測試用出處，不是史料原文。',
          license: 'Public domain',
          skipGates: true,
          skipManifest: item.skipManifest,
        })
      } catch (error) {
        message = error.message
      }
      const after = digest(root, watched)
      const restored = JSON.stringify(before) === JSON.stringify(after)
      check(item.label, message.includes(item.label) && restored)
    }

    const root = join(base, 'ok')
    const era = 'selftest'
    const id = 'ok-person'
    const packRel = 'src/pack.ts'
    mkdirSync(join(root, 'src'), { recursive: true })
    mkdirSync(join(root, 'public', 'portraits'), { recursive: true })
    writeFileSync(
      join(root, packRel),
      "export const people = [\n  { id: 'ok-person', name: '單行人物', role: '測試' },\n]\n",
    )
    writeFileSync(
      join(root, 'public', 'portraits', 'manifest.json'),
      JSON.stringify({ count: 0, portraits: [] }, null, 2) + '\n',
    )
    writeJpeg(join(root, 'public', 'portraits', era, `${id}.jpg`), 1024, 1024)
    try {
      registerPortrait({
        root,
        era,
        id,
        pack: packRel,
        basis: '測試用出處，不是史料原文。',
        license: 'Public domain',
        skipGates: true,
      })
      const manifest = JSON.parse(readFileSync(join(root, 'public', 'portraits', 'manifest.json'), 'utf8'))
      const packed = readFileSync(join(root, packRel), 'utf8')
      const ok =
        manifest.count === 1 &&
        manifest.portraits[0].id === id &&
        packWired(packed, id, `/portraits/${era}/${id}.jpg`) &&
        existsSync(join(root, 'public', 'portraits', '_thumb', era, `${id}-80.jpg`)) &&
        existsSync(join(root, 'public', 'portraits', '_thumb', era, `${id}-192.jpg`))
      if (ok) console.log('  入庫成功 — 通過')
      else {
        failed++
        console.error('  入庫成功 — 結果不完整')
      }
    } catch (error) {
      failed++
      console.error(`  入庫成功 — ${error.message}`)
    }

    failed += verifySelftest(base)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
  console.log(`register_portrait --selftest — 失敗 ${failed} 項`)
  process.exit(failed ? 1 : 0)
}

function writeVerifyFixture(root, { thumb = true, manifest = true } = {}) {
  const era = 'kojoseon'
  const id = 'ci-person'
  const packRel = PACK_BY_ERA[era]
  mkdirSync(join(root, 'reports'), { recursive: true })
  mkdirSync(join(root, 'src', 'countries', 'korea'), { recursive: true })
  mkdirSync(join(root, 'public', 'portraits', era), { recursive: true })
  writeFileSync(
    join(root, 'reports', 'portraits-pd-korea.json'),
    JSON.stringify({ country: 'korea', people: [{ era, id, chosen: { commons_file: 'File:x.jpg' } }] }, null, 2) +
      '\n',
  )
  writeJpeg(join(root, 'public', 'portraits', era, `${id}.jpg`), 32, 32)
  if (thumb) {
    writeJpeg(join(root, 'public', 'portraits', '_thumb', era, `${id}-80.jpg`), 8, 8)
    writeJpeg(join(root, 'public', 'portraits', '_thumb', era, `${id}-192.jpg`), 8, 8)
  }
  writeFileSync(
    join(root, 'public', 'portraits', 'manifest.json'),
    JSON.stringify(
      {
        count: manifest ? 1 : 0,
        portraits: manifest ? [{ era, id, name: '測例', file: `${era}/${id}.jpg`, basis: '測試' }] : [],
      },
      null,
      2,
    ) + '\n',
  )
  writeFileSync(
    join(root, packRel),
    `export const people = [\n  {\n    id: '${id}',\n    name: '測例',\n    portrait: '/portraits/${era}/${id}.jpg',\n  },\n]\n`,
  )
}

function runVerifyCli(root, refs) {
  return spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--verify', '--country=korea'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      HF_PORTRAIT_ROOT: root,
      HF_PORTRAIT_REF_DIR: refs,
    },
  })
}

function verifySelftest(base) {
  let failed = 0
  const expect = (label, result, code) => {
    if (result.status === code) console.log(`  ${label} — 通過`)
    else {
      failed++
      console.error(`  ${label} — 期望結束碼 ${code}，實得 ${result.status}`)
      if (result.stdout) console.error(result.stdout.trim())
      if (result.stderr) console.error(result.stderr.trim())
    }
  }

  const presentRoot = join(base, 'verify-refs-present')
  const presentRefs = join(base, 'verify-refs-present-dir')
  writeVerifyFixture(presentRoot)
  mkdirSync(presentRefs, { recursive: true })
  expect('倉外目錄存在但缺原圖時 --verify 失敗', runVerifyCli(presentRoot, presentRefs), 1)

  const absentRoot = join(base, 'verify-refs-absent')
  const absentRefs = join(base, 'verify-refs-absent-missing')
  writeVerifyFixture(absentRoot)
  expect('倉外目錄不存在且庫內資產齊全時 --verify 通過', runVerifyCli(absentRoot, absentRefs), 0)

  const absentThumbRoot = join(base, 'verify-refs-absent-no-thumb')
  writeVerifyFixture(absentThumbRoot, { thumb: false })
  expect('倉外目錄不存在但缺縮圖時 --verify 失敗', runVerifyCli(absentThumbRoot, absentRefs), 1)

  const absentManifestRoot = join(base, 'verify-refs-absent-no-manifest')
  writeVerifyFixture(absentManifestRoot, { manifest: false })
  expect('倉外目錄不存在但缺 manifest 時 --verify 失敗', runVerifyCli(absentManifestRoot, absentRefs), 1)

  return failed
}

if (hasFlag('selftest')) {
  selftest()
} else if (hasFlag('verify')) {
  const country = argValue('country')
  if (!country) {
    console.error('用法：node scripts/register_portrait.mjs --verify --country=<國>')
    process.exit(1)
  }
  try {
    verifyCountry(country)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
} else {
  try {
    registerPortrait({
      era: argValue('era'),
      id: argValue('id'),
      pack: argValue('pack'),
      basis: argValue('basis'),
      license: argValue('license'),
      attribution: argValue('attribution'),
    })
    console.log(`已入庫 ${argValue('era')}/${argValue('id')}`)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
