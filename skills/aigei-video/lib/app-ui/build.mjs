import {androidHome,setting} from '../env.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const dx=path.join(androidHome,'packages/dalvik-dx-14.0.0_r21.jar')
const here=path.dirname(fileURLToPath(import.meta.url))
const dir=path.join(androidHome,'temp/ag-reader')
const run=(cmd,args)=>execFileSync(cmd,args,{cwd:dir,windowsHide:true,stdio:'inherit'})
if(createHash('sha256').update(fs.readFileSync(dx)).digest('hex')!=='9b13bc80bf86f193f8de9c959f52a8ff83fc85a1cc552f5126f1140da9b85a36')throw Error('dx checksum')
fs.mkdirSync(dir,{recursive:true})
// 仅供 javac 检查类型，设备实际使用系统自带的三个类。只将 ScreenReader 打包。
const api={
  UiAutomatorTestCase:'package com.android.uiautomator.testrunner; public class UiAutomatorTestCase { public native com.android.uiautomator.core.UiDevice getUiDevice(); }',
  UiDevice:'package com.android.uiautomator.core; public class UiDevice { public native String getCurrentPackageName(); public native void dumpWindowHierarchy(String name); }',
  Configurator:'package com.android.uiautomator.core; public class Configurator { public static native Configurator getInstance(); public native Configurator setWaitForIdleTimeout(long ms); }'
}
for(const [k,s] of Object.entries(api))fs.writeFileSync(path.join(dir,k+'.java'),s)
run('javac',['-encoding','utf8','-d','.',...Object.keys(api).map(x=>x+'.java'),path.join(here,'ScreenReader.java')])
run(setting('AG_BUILD_JAVA')||'java',['-cp',dx,'com.android.dx.command.Main','--dex','--output=reader.jar','aigei/ScreenReader.class'])
fs.mkdirSync(path.join(androidHome,'bin'),{recursive:true})
fs.copyFileSync(path.join(dir,'reader.jar'),path.join(androidHome,'bin/ag-reader.jar'))
