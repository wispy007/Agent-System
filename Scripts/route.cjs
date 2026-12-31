'use strict'
// 模型选择阶段。本工具只查询显式参数，绝不解释自然语言或发放授权。
const fs = require('node:fs'), path = require('node:path')
const {parseArgs} = require('node:util')
const config = require('./routes.json')
const base = path.resolve(__dirname, '..')
const projects = path.resolve(process.env.AGENT_PROJECTS_DIR || path.join(base, '../Agent-Projects'))
const tiers = ['T1', 'T2', 'T3', 'T4']
function ensure(ok, message) { if (!ok) throw new Error(message) }
function readRegistry(dir = projects) {
  const file = path.join(dir, 'registry.json')
  if (!fs.existsSync(file)) return {}
  const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  ensure(data && typeof data === 'object' && !Array.isArray(data), '登记表应为对象')
  return data
}
function normalized(p) {
  ensure(typeof p === 'string' && p, '目录必须是非空路径')
  const win = /^[A-Za-z]:[\\/]|^\\\\/.test(p)
  const lib = win ? path.win32 : path.posix
  ensure(lib.isAbsolute(p), '请指定绝对目录')
  const value = lib.normalize(p)
  const clean = value.length > lib.parse(value).root.length ? value.replace(/[\\/]$/, '') : value
  return win ? clean.toLowerCase() : clean
}
function roots(registry) {
  const seen = new Set(), list = []
  for (const [name, paths] of Object.entries(registry)) {
    ensure(name.trim() && !/[\\/:]/.test(name) && !['.', '..'].includes(name), '无效产品名')
    ensure(Array.isArray(paths) && paths.length, '产品缺少登记目录')
    for (const root of paths) {
      const key = normalized(root)
      ensure(!seen.has(key), '同一路径不能重复登记')
      seen.add(key)
      list.push({name, root, key})
    }
  }
  return list.sort((a, b) => b.key.length - a.key.length)
}
function match(cwd, registry) {
  const here = normalized(cwd)
  return roots(registry).find(({key}) => here === key ||
    here.startsWith(key + (/[\\/]$/.test(key) ? '' : key.startsWith('/') ? '/' : '\\'))) || null
}
function accepts(rule, role) {
  return !role || rule.role === role || rule.additionalRoles?.includes(role)
}
function lookup(options = {}, dir = projects) {
  const {role, stage, tier, cwd, with:extra = [], 'ai-native':ai} = options
  if (role) ensure(Object.hasOwn(config.roles, role), '未知角色')
  if (tier) ensure(tiers.includes(tier), '未知任务等级')
  if (ai) ensure(['on','off'].includes(ai), 'AI 开关仅支持 on 或 off')
  const requested = extra.flatMap(x => x.split(',')).map(x => x.trim())
  ensure(requested.every(Boolean), '--with 条件不能为空')
  if (!stage) {
    ensure(!extra.length && !ai && !tier, '先提供 --stage')
    return {status:'needs-stage', role:role || null, files:[], mode:'仅列索引。按原话选择阶段，不推断授权',
      stages:Object.keys(config.stages).filter(k => accepts(config.stages[k],role))}
  }
  ensure(Object.hasOwn(config.stages,stage), '未知阶段，请查看 --list')
  const current = config.stages[stage]
  ensure(accepts(current,role), '角色与阶段冲突')
  const selected = role || current.role
  const quick = tier === 'T1' && (Boolean(current.quick) || stage === 'copy')
  const flags = new Set([...(quick && stage === 'prototype-code' ? [] : current.needs || []), ...requested])
  for (const key of flags) ensure(Object.hasOwn(config.conditions,key) && !['ai','quick'].includes(key), '未知条件，AI 请用 --ai-native')
  if (flags.has('interaction')) flags.add('ui')
  const pm = selected === '产品经理'
  ensure(pm ? !flags.has('engineering') : ai !== 'on' && !flags.has('quality') && !flags.has('ai-product'), '条件与角色冲突')
  if (ai === 'on') flags.add('ai')
  const files = new Set(), sections = {}, complete = new Set()
  function add(ref) {
    const [name, heading] = ref.split('#')
    const file = path.join(base, name)
    files.add(file)
    if (!heading) { complete.add(file); delete sections[file] }
    else if (!complete.has(file) && !sections[file]?.includes(heading)) (sections[file] ||= []).push(heading)
  }
  if (['T3','T4'].includes(tier) && ['technical-design','design','delivery'].includes(stage)) flags.add('verification')
  if (['T3','T4'].includes(tier) && ['technical-design','coding','delivery'].includes(stage)) flags.add('engineering')
  config.common.forEach(ref => {
    if (!quick || !ref.endsWith('#任务等级')) add(ref)
  })
  add(config.roles[selected])
  add(quick && current.quick || current.doc)
  for (const ref of current.also || []) add(ref)
  if (tier === 'T1') flags.add('quick')
  for (const flag of flags) config.conditions[flag].forEach(add)
  const product = cwd ? match(cwd, readRegistry(dir)) : null
  if (product) {
    const home = path.join(dir, product.name)
    files.add(path.join(home,'AGENTS.md'))
    for (const [flag, name] of [['ui','UI设计规范.md'],['interaction','交互设计规范.md']]) {
      const spec = path.join(home,'Common','设计规范',name)
      if (flags.has(flag) && fs.existsSync(spec)) files.add(spec)
    }
  }
  if (product && (flags.has('ui') || flags.has('skills'))) {
    const local = path.join(dir,'Local','技能配置.md')
    if (fs.existsSync(local)) files.add(local)
  }
  if (product && flags.has('cooperation')) {
    const local = path.join(dir,'Local','协作配置.md')
    if (fs.existsSync(local)) files.add(local)
  }
  const missing = [...files].filter(f => !fs.existsSync(f) || !fs.statSync(f).isFile())
  return {status:missing.length?'missing':'ok', role:selected, stage, tier:tier || null,
    mode:current.mode, authorization:'回查原始指令和项目约束，索引不授权', aiNative:ai === 'on',
    product:product && {name:product.name, root:product.root}, files:[...files], sections,
    optional:tier === 'T1' ? [] : (current.optional || []).filter(ref => !files.has(path.join(base,ref))), missing}
}
module.exports = {base, projects, config, readRegistry, roots, match, lookup}
if (require.main === module) {
  try {
    const {values,tokens} = parseArgs({tokens:true,options:{
      role:{type:'string'}, stage:{type:'string'}, tier:{type:'string'}, cwd:{type:'string'},
      with:{type:'string', multiple:true}, 'ai-native':{type:'string'}, list:{type:'boolean'},
      task:{type:'string'}
    }})
    const used = new Set()
    for (const {name} of tokens) {
      ensure(name === 'with' || !used.has(name), '不能重复指定 --'+name)
      used.add(name)
    }
    for (const v of Object.values(values)) ensure(v !== '', '参数不能为空')
    if (values.task) process.stderr.write('旧 --task 仅兼容接收，不分析内容。请由智能体指定 --stage。\n')
    if (values.list) ensure(Object.keys(values).length === 1, '--list 单独使用')
    const out = values.list ? {stages:config.stages,conditions:Object.keys(config.conditions).filter(k=>!['ai','quick'].includes(k))} : lookup(values)
    console.log(JSON.stringify(out,null,2))
    if (out.status === 'missing') process.exitCode = 1
  } catch (e) { console.error(e.message); process.exitCode = 2 }
}
