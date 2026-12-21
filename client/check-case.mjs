import fs from 'fs'
import path from 'path'

const src = path.resolve('src')
const bad = []

const walk = d =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])

const tries = f => [
  f,
  ...['.js', '.jsx', '.ts', '.tsx', '.css', '.json'].map(x => f + x),
  ...['.js', '.jsx', '.ts', '.tsx'].map(x => path.join(f, 'index' + x)),
]

function realPath(p) {
  let cur = src
  for (const part of path.relative(src, p).split(path.sep)) {
    if (!part) return null
    const hit = fs.readdirSync(cur).find(n => n.toLowerCase() === part.toLowerCase())
    if (!hit) return null
    cur = path.join(cur, hit)
  }
  return cur
}

for (const file of walk(src).filter(f => /\.(jsx?|tsx?)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8')
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"]((?:\.{1,2}\/|@\/)[^'"?]+)['"]/g)) {
    const spec = m[1]
    const base = spec.startsWith('@/') ? path.join(src, spec.slice(2)) : path.resolve(path.dirname(file), spec)
    if (path.relative(src, base).startsWith('..')) continue
    let ok = false
    for (const t of tries(base)) {
      const rp = realPath(t)
      if (!rp || !fs.statSync(rp).isFile()) continue
      ok = true
      if (rp !== t) {
        bad.push(`${path.relative(src, file)} imports "${path.relative(src, t)}" but the file on disk is "${path.relative(src, rp)}"`)
      }
      break
    }
    if (!ok) bad.push(`${path.relative(src, file)} imports "${spec}" but no such file exists`)
  }
}

if (bad.length) {
  console.log('FIX THESE:\n' + bad.join('\n'))
  process.exit(1)
}
console.log('All imports match the file names. Safe for GitHub.')