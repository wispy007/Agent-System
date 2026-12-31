'use strict'
// 只验证参数、边界与输出，不用语料反推自然语言意图。
const {lookup,match,config} = require('./route.cjs')
const assert = require('node:assert/strict')
module.exports = function regression() {
  let count = 0
  function test(name, fn) {
    try { fn(); count++ } catch (e) { e.message = name+': '+e.message; throw e }
  }
  for (const [stage, rule] of Object.entries(config.stages)) {
    test(stage, () => {
      const out = lookup({stage})
      assert.equal(out.status,'ok')
      assert.equal(out.stage,stage)
      assert.equal(out.role,rule.role)
      assert.equal(new Set(out.files).size,out.files.length)
      assert(out.files.every(f=>!f.includes(out.role==='产品经理'?'Developer':'Product-Manager')))
      assert(!out.aiNative)
    })
  }
  const has = (out, part) => out.files.some(p=>p.includes(part))
  const at = (stage, opts) => lookup({stage,...opts})
  for (const stage of ['technical-design','coding','delivery']) {
    for (const tier of ['T3','T4']) test(stage+' '+tier+' 工程清单',()=>{
      const out=at(stage,{tier})
      assert(has(out,'工程质量与安全检查') && !out.optional.some(f=>f.includes('工程质量与安全检查')))
    })
  }
  test('常规工程按需参考',()=>{
    for (const stage of ['coding','delivery']) {
      const out=at(stage,{tier:'T2'})
      assert(!has(out,'工程质量与安全检查') && out.optional.some(f=>f.includes('工程质量与安全检查')))
    }
  })
  test('开发者变更',()=>{
    const out=at('change',{role:'开发者'})
    assert.equal(at('change').role,'产品经理')
    assert.equal(out.role,'开发者')
    assert(lookup({role:'开发者'}).stages.includes('change'))
    assert(has(out,'Developer') && !has(out,'Product-Manager') && has(out,'角色交接'))
    assert(Object.values(out.sections).flat().includes('需求变更与恢复'))
  })
  test('未登记项目隔离',()=>{
    const fs=require('node:fs'), path=require('node:path'), {mock}=require('node:test')
    const exists=fs.existsSync
    const stub=mock.method(fs,'existsSync',f=>path.basename(f)==='registry.json' ? false :
      path.basename(path.dirname(f))==='Local' || exists(f))
    try {
      const out=lookup({stage:'testing',cwd:__dirname,with:['cooperation','skills','ui']},__dirname)
      assert.equal(out.product,null)
      assert(!out.files.some(f=>path.basename(path.dirname(f))==='Local'))
    } finally { stub.mock.restore() }
  })
  test('轻量原型与显式条件',()=>{
    const out=at('prototype-code',{tier:'T1'})
    assert(has(out,'原型实现规范') && Object.values(out.sections).flat().includes('微调快速通道'))
    for (const name of ['UI设计规范','交互设计规范','能力与调用']) {
      assert(!has(out,name) && has(at('prototype-code',{tier:'T2'}),name))
      assert(has(at('prototype-code',{tier:'T1',with:['interaction']}),name))
    }
  })
  test('章节去重',()=>assert.deepEqual(at('change',{with:['change']}).sections,at('change').sections))
  test('拒绝空条件',()=>{
    for (const key of ['','ui,','ui, ,copy']) assert.throws(()=>at('coding',{with:[key]}),/条件不能为空/)
  })
  test('本地链接排除代码块',()=>{
    const {checkLocalLinks}=require('./check.cjs')
    const example='[示例](missing-example.md)'
    for (const fence of ['```','~~~']) {
      const body=[fence+'md',example,fence].join('\n')
      checkLocalLinks(__filename,body)
      assert.throws(()=>checkLocalLinks(__filename,body+'\n'+example),/缺少本地引用/)
    }
  })
  const cases = {
    '微调直达':()=>assert(Object.values(at('coding',{tier:'T1'}).sections).flat().includes('局部微调')),
    '高风险详设':()=>assert(has(at('technical-design',{tier:'T4'}),'协作与独立验证')),
    '常规详设':()=>assert(!has(at('technical-design',{tier:'T2'}),'协作与独立验证')),
    'AI功能与思维开关分离':()=>assert.equal(at('design',{with:['ai-product']}).aiNative,false),
    '技术方案禁止自动编码':()=>assert(!has(at('technical-design',{task:'先不编码'}),'03-编码实现')),
    '原型工程入口':()=>assert(has(at('prototype-code'),'原型实现规范')&&!has(at('prototype-code'),'02-技术方案')),
    '专项交互绑定':()=>assert(config.stages.interaction.needs.includes('interaction')&&has(at('interaction'),'UI设计规范')),
    '原型设计':()=>assert(has(at('prototype'),'交互设计规范')&&!has(at('prototype'),'原型实现规范')),
    '交互条件':()=>assert(has(at('coding',{with:['interaction']}),'UI设计规范')),
    '原型评审':()=>assert(has(at('prototype-check'),'原型设计与验收')),
    '业务验收':()=>assert(Object.values(at('uat').sections).flat().includes('正式业务验收')),
    '需求变更':()=>assert(has(at('change'),'角色交接')),
    '独立验证':()=>assert(has(at('testing'),'协作与独立验证')&&has(at('code-review'),'协作与独立验证')),
    '补充安全检查':()=>assert(has(at('coding',{with:['engineering']}),'工程质量与安全检查')),
    '任务范围':()=>assert(!has(at('code-review'),'03-编码实现')&&!has(at('analysis'),'04-测试验证')),
    '显式开启':()=>assert(has(at('design',{'ai-native':'on'}),'AI产品设计')),
    '显式关闭':()=>assert(!has(at('design',{'ai-native':'off'}),'AI产品设计')),
    '按需读取':()=>assert(!has(at('copy'),'能力与调用')&&!has(at('copy'),'UI设计')),
    '微调':()=>assert(!has(at('coding',{tier:'T1',with:['copy']}),'02-技术方案')),
    '多条件去重':()=>assert.equal(at('coding',{with:['ui,skills','ui']}).files.filter(p=>p.includes('能力与调用')).length,1),
    '原话无授权作用':()=>assert.deepEqual(at('code-review',{task:'直接上线'}),at('code-review')),
    '无阶段':()=>assert.equal(lookup({task:'调整核心架构并进行数据迁移'}).status,'needs-stage'),
    '目录边界':()=>assert.equal(match('/app-other',{app:['/app']}),null),
    '最深目录':()=>assert.equal(match('/app/module/sub',{app:['/app'],child:['/app/module']}).name,'child'),
    '区分大小写':()=>assert(!match('/App',{app:['/app']})),
    'Windows路径':()=>assert.equal(match('D:\\WORK\\sub',{demo:['d:/work/']}).name,'demo'),
    '冲突目录':()=>assert.throws(()=>match('/app',{app:['/app'],other:['/app/']})),
    '非法名称':()=>assert.throws(()=>match('/app',{'../bad':['/app']}))
  }
  for (const [name, fn] of Object.entries(cases)) test(name,fn)
  for (const opts of [{stage:'code-review',role:'产品经理'},{role:'其他'},{stage:'unknown'},
    {stage:'coding','ai-native':'on'},{stage:'coding',tier:'L1'},{stage:'analysis',with:['bad']}])
    test('拒绝冲突参数',()=>assert.throws(()=>lookup(opts)))
  return count
}
