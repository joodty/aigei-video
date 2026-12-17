import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const files = process.argv.slice(2)
if (!files.length) {
  console.error('用法：node music40-check.mjs 目录1/render/result.json 目录2/render/result.json …')
  process.exit(1)
}

const seen = new Map()
let repeats = 0
for (const file of files) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  const video = path.resolve(path.dirname(file), 'final.mp4')
  const hash = crypto.createHash('sha256').update(fs.readFileSync(video)).digest('hex')
  if (data.sha256 !== hash || data.frames !== 1200 || data.tracks?.length !== 3) {
    throw new Error('成片与记录不符，请重新核对 ' + file)
  }
  for (const [i, track] of data.tracks.entries()) {
    if (!track.sha256 || !track.detailUrl || track.at !== 5 + i * 10) {
      throw new Error('缺少曲目来源或起点有误 ' + file)
    }
    const label = data.scene + ' 第' + (i + 1) + '首「' + track.query + '」'
    const keys = [track.sha256, track.detailUrl.split(/[?#]/)[0]]
    const prior = keys.map(k => seen.get(k)).find(Boolean)
    if (prior) {
      console.warn('重复用曲：' + prior + ' / ' + label)
      repeats++
    }
    for (const k of keys) if (!seen.has(k)) seen.set(k, label)
  }
}
console.log(files.length + ' 条成片，' + files.length * 3 + ' 段配乐，' + repeats + ' 处重复')
if (repeats) process.exitCode = 2
