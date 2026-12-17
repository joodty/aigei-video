import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { PipelineError } from './env.mjs'

// 搜索标签只用于找候选。广告用途还要核实详情页及协议正文。
export const candidateCodes = ['cce0', 'cc0', 'cce_by', 'by', 'cc_by']

function block(message) {
  throw new PipelineError(20, 'rights', 'COMMERCIAL_RIGHTS_REQUIRED', message)
}

export function verifyRights(jobPath, files) {
  const dir = path.dirname(path.resolve(jobPath))
  const manifest = path.join(dir, 'rights.json')
  if (!fs.existsSync(manifest)) block('缺少免费商用核验记录 ' + manifest + '，请按 references/rights.md 核验后再制作')
  const rows = JSON.parse(fs.readFileSync(manifest, 'utf8').replace(/^\uFEFF/, ''))
  if (!Array.isArray(rows)) block('rights.json 必须为核验记录数组')
  const credits = new Set()
  for (const {file, url, audio, license, sha256} of files) {
    if (!file || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) block('缺少选定素材文件 ' + file)
    const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
    const r = rows.find(row => row.sha256 === hash && (!url || url === row.url))
    if (!r || (sha256 && sha256 !== hash)) block('未核验或文件已更换 ' + file)
    if (!r.license?.trim() || (license && license !== r.license) || !r.url?.trim() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(r.checkedAt) || !r.evidence?.trim() ||
        !fs.statSync(path.resolve(dir,r.evidence),{throwIfNoEntry:false})?.size ||
        !fs.statSync(path.resolve(dir,r.evidence)).isFile()) block('缺少对应许可、日期或存档 ' + file)
    if (r.freeCommercialAd !== true || r.thirdPartyCleared !== true ||
        !['none','caption'].includes(r.attribution)) block('广告授权、第三方权利或署名要求未核清 ' + file)
    if (audio) {
      if (!url || !candidateCodes.includes(audio.licenseCode) || r.license !== audio.licenseLabel) {
        block('请重新采集明确免费可商用的音频 ' + file)
      }
      if (audio.licenseCode.endsWith('by') && r.attribution !== 'caption') block('需按协议署名 ' + file)
    }
    if (r.attribution === 'caption') {
      if (!r.credit?.trim()) block('缺少完整署名 ' + file)
      credits.add(r.credit.trim())
    }
  }
  return [...credits].map(line => '\n' + line).join('')
}
