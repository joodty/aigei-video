export * from '../../aigei-video/lib/env.mjs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
export const SKILL_ROOT=path.resolve(fileURLToPath(new URL('../',import.meta.url)))
