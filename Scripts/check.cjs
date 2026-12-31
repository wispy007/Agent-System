'use strict'
// 默认仅检查发布包。显式 --local 时才读取用户目录。
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const {base, projects, config, roots, readRegistry, match} = require('./route.cjs')
const all = new Set(), targets = new Set()
function walk(dir, prefix = '') {
  for (const item of fs.readdirSync(dir,{withFileTypes:true})) {
    if (item.name === '.git') continue
    const key = prefix + item.name
    assert(!item.isSymbolicLink(), '不分发外部链接 '+key)
    assert(!/^(?:Agent-Projects|Local|node_modules)(?:\/|$)|(?:^|\/)(?:registry\.json|\.env(?:\..*)?|id_rsa)$|\.(?:pem|pfx|key)$/i.test(key),'检查私有文件 '+key)
    if (item.isDirectory()) walk(path.join(dir,item.name),key+'/')
    else all.add(key)
  }
}
function read(key) { return fs.readFileSync(path.join(base,key),'utf8') }
function link(owner, ref) {
  if (/^(?:https?:|mailto:)/i.test(ref)) return
  const [file, section] = decodeURIComponent(ref).split('#')
  const key = file ? path.posix.join(path.posix.dirname(owner),file) : owner
  assert(all.has(key),owner+' → '+ref)
  if (key !== owner) targets.add(key)
  if (section) {
    const headings = read(key).split(/\r?\n/).filter(l=>/^#+ /.test(l)).map(l=>l.replace(/^#+ /,'').trim())
    assert(headings.includes(section),owner+' → '+ref)
  }
}
function outsideFences(text) {
  return text.replace(/^ {0,3}(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[ \t]*\r?$/gm,'')
}
function checkPackage() {
  walk(base)
  for (const file of all) {
    if (!/\.(md|cjs|json|txt|js|yml|yaml)$/i.test(file)) continue
    const text = read(file)
    assert(!/(?:[A-Z]:[\\/]Users[\\/]|\/(?:home|Users)\/(?!yourname\/)[^/\s]+\/|~[\\/]\.[\w-]+(?:-fabric[\\/]|[\\/](?:config[\\/])?skills[\\/])|gh[pousr]_[a-z0-9]{28,}|github_pat_[a-z0-9_]{25,}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----)/i.test(text),'检查敏感内容 '+file)
    if (!file.endsWith('.md')) continue
    assert(text.trim(),file)
    const body = outsideFences(text)
    for (const [,ref] of body.matchAll(/\]\(([^)]+)\)/g)) link(file,ref)
  }
  const version = read('AGENTS.md').match(/\d+\.\d+\.\d+/)?.[0]
  assert(version && read('README.md').includes('v'+version),'版本不一致')
  const refs = [...config.common,...Object.values(config.roles),...Object.values(config.conditions).flat()]
  for (const [id, stage] of Object.entries(config.stages)) {
    assert(stage.mode && Object.hasOwn(config.roles,stage.role),id)
    for (const role of stage.additionalRoles || []) assert(Object.hasOwn(config.roles,role),id+' '+role)
    for (const flag of stage.needs || []) assert(Object.hasOwn(config.conditions,flag),id+' '+flag)
    refs.push(stage.doc,...(stage.optional || []),...(stage.also || []))
    if (stage.quick) refs.push(stage.quick)
  }
  for (const id of Object.keys(config.stages)) {
    assert(!Object.hasOwn(Object.prototype,id),'保留的阶段名 '+id)
  }
  for (const ref of refs) link('AGENTS.md',ref)
  for (const file of all) if (file.endsWith('.md') && !['AGENTS.md','README.md'].includes(file))
    assert(targets.has(file),'无入口 '+file)
}
function checkLocalLinks(file, text = fs.readFileSync(file, 'utf8')) {
  const body = outsideFences(text)
  assert(text.trim(), '本地入口为空 '+file)
  for (const [,rel,heading] of body.matchAll(/\]\(([^)]+\.md)(?:#([^)]+))?\)/g)) {
    if (/^https?:/i.test(rel)) continue
    const target = path.resolve(path.dirname(file),rel)
    assert(fs.existsSync(target) && fs.statSync(target).isFile(),'缺少本地引用 '+rel)
    if (heading) assert(fs.readFileSync(target,'utf8').split(/\r?\n/).some(line =>
      /^#+ /.test(line) && line.replace(/^#+ /,'').trim() === heading),'缺少本地章节 '+heading)
  }
}
function checkLocal(dir) {
  const registry = readRegistry(dir), list = roots(registry)
  assert(list.length, '本地映射为空')
  for (const {name,root,key} of list) {
    assert(fs.statSync(root).isDirectory(), '登记目录无效 '+root)
    assert.equal(match(root,registry)?.key,key)
  }
  for (const name of Object.keys(registry)) checkLocalLinks(path.join(dir,name,'AGENTS.md'))
  for (const name of ['技能配置.md','协作配置.md']) {
    const file = path.join(dir,'Local',name)
    if (fs.existsSync(file)) checkLocalLinks(file)
  }
  return {products:Object.keys(registry).length,roots:list.length}
}
module.exports = {checkLocal,checkLocalLinks}
if (require.main === module) {
  const args = process.argv.slice(2), local = args.length === 1 && args[0] === '--local'
  assert(!args.length || local,'仅支持 --local')
  checkPackage()
  const cases = require('./regression.cjs')()
  const counts = local ? checkLocal(projects) : {}
  console.log(JSON.stringify({status:'PASS',files:all.size,markdown:[...all].filter(k=>k.endsWith('.md')).length,
    stages:Object.keys(config.stages).length,cases,local,...counts}))
}
