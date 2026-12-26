'use strict'
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const src=join(__dirname,'..','dist')
for(const file of ['app','music','patterns','ear','pitch','glyphs','d3.min']){
  execFileSync(process.execPath,['--check',join(src,file+'.js')],{stdio:'inherit'})
}
for(const check of ['harmony','custom','bass','audio','listener']){
  execFileSync(process.execPath,[join(__dirname,check+'.cjs')],{cwd:src,stdio:'inherit'})
}
