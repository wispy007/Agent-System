'use strict'
const {route,match,routes,methods,registry,base,products}=require('./route.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
function checkFile(p){assert.ok(fs.statSync(p).isFile()&&fs.readFileSync(p,'utf8').trim().length>20,p)}
const files=fs.readdirSync(base,{recursive:true}).filter(p=>!p.startsWith('.git')&&/\.(md|json|cjs)$/.test(p))
for(const p of files)checkFile(path.join(base,p))
assert.equal(routes.length,5)
for(const [i,r] of routes.entries()){
 assert.equal(r.id,String(i+1).padStart(2,'0'))
 for(const p of [r.path,...r.read]){const [file,section]=p.split('#');checkFile(path.join(base,file));if(section)assert(fs.readFileSync(path.join(base,file),'utf8').split(/\r?\n/).includes('## '+section),section)}
 const doc=fs.readFileSync(path.join(base,r.path),'utf8')
 for(const h of ['## 先核对','## 执行','## 完成条件','## 边界'])assert.ok(doc.includes(h),r.path)
 for(const p of r.read)assert.ok(doc.includes(path.relative(path.dirname(r.path),p).split(path.sep).join('/')),p)
}
assert.deepEqual(routes.map(r=>r.name),['需求识别','功能设计','原型实现','产品评审','设计定稿'])
assert.equal(methods.length,8)
const pm='01-Roles/Product-Manager/',shared='02-Shared/'
const doc=fs.readFileSync(path.join(base,pm+'产品经理工作原则.md'),'utf8')
assert.equal(doc.match(/^## /gm).length,4)
assert(doc.includes('已定稿'))
assert.equal(doc.match(/^\d\. \*\*/gm).length,7)
assert.equal(fs.readdirSync(path.join(base,pm+'Workflows')).length,5)
const localMethods=methods.filter(m=>m.path.startsWith(pm+'Methods/'))
assert.deepEqual(fs.readdirSync(path.join(base,pm+'Methods')).sort(),localMethods.map(m=>path.basename(m.path)).sort())
assert.equal(methods.find(m=>m.name==='交互设计').path,shared+'交互设计规范.md')
for(const role of ['Developer','Product-Manager'])for(const dir of ['Methods','Workflows','Standards','Checklists','Templates'])assert(fs.statSync(path.join(base,'01-Roles',role,dir)).isDirectory())
for(const n of ['UI设计规范','交互设计规范','数据展示规范','文案规范','角色交接规范']){
 const p=n+'.md'
 checkFile(path.join(base,shared,p))
 assert.equal(files.filter(x=>path.basename(x)===p).length,1)
}
for(const m of methods)checkFile(path.join(base,m.path))
const finalCases=[
 ['设计定稿','05'],['编写验收标准','05'],['编写原型验收标准','05'],['补充 PRD 中的验收标准','05'],
 ['写需求文档','05'],['评审验收标准','04'],['验收产品','04'],['验收原型','03'],
 ['按验收标准验收原型','03'],['先评审原型，再设计定稿','04','05'],['先分析需求，再编写验收标准','01','05'],
 ['评审 PRD，先别定稿','04'],['按设计定稿修复代码','','']
]
for(const [task,id,next] of finalCases){
 const result=route(base,task)
 assert.equal(result.flows.join(','),id,task)
 if(next)assert.deepEqual(result.nextFlows,[next],task)
 if(id==='05'){
  assert.equal(result.role,'产品经理',task)
  assert(result.optional.includes(path.join(base,pm+'Templates/PRD模板.md')),task)
 }
 if(!id)assert.equal(result.role,'开发者',task)
}
const finalDoc=fs.readFileSync(path.join(base,routes[4].path),'utf8')
for(const item of ['已定稿','独立维护最终产品规格','默认放在 PRD','独立成文','正式开发时','## 定稿权限','产品负责人本人','已明确授权的小调整','可自主定稿','跨产品经验','定稿不自动启动'])assert(finalDoc.includes(item),item)
const prdText=fs.readFileSync(path.join(base,pm+'Templates/PRD模板.md'),'utf8')
assert.equal(prdText.match(/^## /gm).length,7)
for(const key of ['需求编号','验收编号','Given','When','Then','原型版本','计算口径','变更记录'])assert(prdText.includes(key),key)
const reviewCases=[
 ['评审需求识别报告','04'],['需求识别阶段正式评审','04'],['独立评审需求拆解结果','04'],
 ['功能设计评审','04'],['评审原型是否解决用户问题','04'],['验收原型','03'],
 ['先识别需求，再评审','01','04'],['先做功能设计，再评审','02','04'],
 ['先做需求识别，暂不评审','01'],['只评审原型，不做设计定稿','04'],['设计定稿','05']
]
for(const [task,id,next] of reviewCases){
 const x=route(base,task)
 assert.deepEqual(x.flows,[id],task)
 if(next)assert.deepEqual(x.nextFlows,[next],task)
 if(id==='04')assert(x.mode.includes('只读'),task)
 if(['01','02','03'].includes(id))assert.equal(x.optional.includes(path.join(base,routes[3].path)),!task.includes('暂不评审'),task)
}
const reviewDoc=fs.readFileSync(path.join(base,routes[3].path),'utf8')
for(const key of ['已定稿','## 三阶段正式评审','待独立评审','独立智能体','日常小调整可自评','原始需求、产品方向及已确认方案','附条件通过','不通过','证据不足','产品负责人本人决定'])assert(reviewDoc.includes(key),key)
for(const item of routes.slice(0,3))assert(fs.readFileSync(path.join(base,item.path),'utf8').includes('04-产品评审.md#三阶段正式评审'))
assert.equal(fs.readFileSync(path.join(base,pm+'Templates/评审报告模板.md'),'utf8').match(/^## /gm).length,4)
const prototypeChecks=['原型验证与交付','验证原型','验收这个原型','原型独立验收','原型复验','交付原型','原型验收','先验证原型，再做产品评审']
for(const task of prototypeChecks){
 const p=route(base,task)
 assert.equal(p.role,'产品经理',task)
 assert.deepEqual(p.flows,['03'],task)
 assert(p.checkSections.includes('原型验收检查'),task)
 if(/验证|验收|复验/.test(task))assert(p.mode.includes('只读'),task)
}
assert.deepEqual(route(base,'先验证原型，再做产品评审').nextFlows,['04'])
assert.deepEqual(route(base,'评审原型验收结果').flows,['04'])
assert.deepEqual(route(base,'验收产品').flows,['04'])
assert.deepEqual(route(base,'先别验收原型，先做需求分析').flows,['01'])
assert.deepEqual(route(base,'先验收原型，再做产品评审').nextFlows,['04'])
const prototypeDoc=fs.readFileSync(path.join(base,routes[2].path),'utf8')
for(const key of ['已定稿','## 原型验证与交付','真实浏览器','待独立验收','P0/P1 清零','P2 已有处理意见','P3'])assert(prototypeDoc.includes(key),key)
for(const level of ['L1','L2','L3']){
 const row=prototypeDoc.split('\n').find(line=>line.startsWith('| '+level+' '))
 assert(row&&row.includes('自测')&&row.includes('独立验收')===(level!=='L1'),level)
}
const cases=[
 ['需求拆解','01'],['拆解这些客户反馈','01'],['先拆解需求，再分析需求','01'],['分析需求','01'],['对标竞品','','竞品分析'],['业务场景分析','','用户与业务场景分析'],['产品方案设计','02','产品方案探索'],['产品架构设计','','产品架构设计'],['功能详细设计',''],['交互设计','','交互设计'],['开始做原型',''],['写PRD','05'],['评审原型，先别改','04'],['优化列表筛选，只给建议','02'],['需求复盘','05'],['分析需求并写 PRD','01'],['帮我翻译这句话',''],['先别做原型，先分析需求','01'],['评审交互原型，不要开发','04'],['只讨论产品方案，别改原型','02'],['梳理业务逻辑','','业务逻辑设计'],['信息架构设计','','信息架构设计'],['需求变更影响分析','','需求变更影响分析'],['设计定稿','05'],['讨论原型实现','03'],['只做需求拆解，不做需求分析','01'],['需求拆解，不要开发','01'],['产品评审','04'],['功能设计','02'],['产品方案探索','02','产品方案探索']
]
for(const [task,ids,method] of cases){
 const result=route(base,task)
 assert.equal(result.flows.join(','),ids,task)
 assert.equal(result.product,null,task)
 if(method)assert.equal(result.methods[0],method,task)
 if(ids==='01'){
  assert.equal(result.methods.length,0,task)
  assert(!result.files.some(f=>f.endsWith('02-需求分析.md')))
 }
 assert.deepEqual(result.missing||[],[],task)
 for(const p of result.optional||[])checkFile(p)
 if(result.role){
 const extra=task==='需求变更影响分析'?1:0
 if(extra)assert(result.files.some(p=>p.endsWith('03-任务执行规范.md')))
 assert.equal(result.files.length,4+result.flows.length+result.methods.length+extra+(task==='功能详细设计'?1:0),task)
 }
}
assert.deepEqual(route(base,'先拆解需求，再分析需求').nextFlows,[])
assert.deepEqual(route(base,'分析需求并写 PRD').nextFlows,['05'])
for(const task of ['优化列表筛选','修复筛选代码'])assert([...route(base,task).files,...route(base,task).optional].some(p=>p.endsWith('交互设计规范.md')&&p.includes('02-Shared')))
const recognitionCases=[
 ['识别客户需求','完整识别'],['识别用户需求','完整识别'],['需求识别','完整识别'],['识别需求','完整识别'],['整理客户反馈','完整识别'],
 ['仅拆解这条需求','仅拆解'],['只做需求拆解，不做需求分析','仅拆解'],
 ['只分析已有需求清单，不要拆解','仅分析'],['分析需求','仅分析'],
 ['先拆解需求，再分析需求','完整识别'],['先做需求识别，再做功能设计','完整识别'],
 ['需求识别后再写 PRD','完整识别']
]
for(const [task,want] of recognitionCases){
 const out=route(base,task)
 assert.equal(out.recognitionScope,want,task)
 assert.deepEqual(out.flows,['01'],task)
 assert.equal(out.files.filter(p=>p.includes('Workflows')).length,1)
 assert(out.files.some(p=>p.endsWith('01-需求识别.md')))
 assert(!out.nextFlows.includes('01'))
}
assert.deepEqual(route(base,'先做需求识别，再做功能设计').nextFlows,['02'])
assert.deepEqual(route(base,'需求识别后再写 PRD').nextFlows,['05'])
for(const r of routes)assert(doc.includes('['+r.id+' '+r.name+']('+r.path.slice(pm.length)+')'),r.name)

const exploreCases=[
 ['需求识别',true,true,true],['分析需求',true,true,true],['只做需求拆解',true,true,true],
 ['需求识别，不要联网',true,false,true],['仅用现有资料，不要提问，分析需求',true,false,false],
 ['分析需求，不用问我',true,true,false],['开启 AI 原生思维，需求识别',true,true,true],
 ['设计定稿',false],['竞品分析',false],['修复代码',false],['翻译一句话',false]]
for(const [task,on,web,ask] of exploreCases){
 const out=route(base,task)
 assert.equal(!!out.exploration,on,task)
 if(!on)continue
 const x=out.exploration
 assert.equal(x.mode,'主动探索')
 assert.equal(x.channels.includes('自主检索'),web,task)
 assert.equal(x.channels.includes('提交者访谈'),ask,task)
 assert.equal(x.interviewSkill,ask?'grilling':null)
 assert.equal(x.manualEntry,ask?'/grill-me':null)
 assert.equal(out.aiNative,task.startsWith('开启 AI'),task)
 assert([...out.files,...out.optional].some(p=>p.endsWith('竞品分析.md')))
}
assert(fs.readFileSync(path.join(base,'03-Skills/角色与任务技能映射.md'),'utf8').includes('/grill-me'))
const aiChecks=[
 ['评审 AI 原型',false],['设计自动化审批流程',false],['智能体产品方案',false],['模型需求分析',false],
 ['AI 天眼需求分析',false],['启用 AI 原生思维',true],['这次开启AI原生思维，分析需求',true],
 ['需求分析，请打开 AI 原生思维。',true],['开启AI原生思维，关闭AI原生思维，设计功能',false],
 ['先不要启用AI原生思维，需求分析',false],['如何开启 AI 原生思维？',false],
 ['讨论「启用 AI 原生思维」的文案',false],['启用 AI 原生思维，调试代码',false],
 ['设计功能',true,'on'],['设计功能',false],['启用AI原生思维，需求分析',false,'off'],
 ['关闭AI原生思维，需求分析',false,'on'],['需求分析',true,'on'],['下一项需求分析',false]
]
for(const [task,expected,flag] of aiChecks){
 const result=route(base,task,undefined,flag)
 assert.equal(result.aiNative,expected,task)
 const selected=[...result.files,...result.optional].filter(f=>f.endsWith('AI产品设计规范.md'))
 assert.equal(selected.length,Number(expected),task)
 for(const f of selected)checkFile(f)
}
assert.throws(()=>route(base,'需求分析',undefined,'unknown'),/on/)
for(const roots of Object.values(registry))for(const cwd of roots)assert.equal(route(cwd,'AI 需求分析').aiNative,false)
assert(doc.includes('创新与前瞻性')&&doc.includes('默认关闭'))

assert(route(base,'评审原型').checkSections.includes('原型验收检查'))
const roleCases=[
 ['修复后从用户视角验收流程','开发者/产品经理',''],
 ['先设计方案再实现','产品经理/开发者','02'],
 ['先评审交互再改代码','产品经理/开发者','04'],
 ['以开发者身份只读诊断报错','开发者',''],
 ['从产品经理视角看接口是否满足需求','产品经理','01'],
 ['重构这个函数','开发者',''],
 ['开发一个新功能','开发者',''],
 ['开发一个登录功能','开发者',''],
 ['先设计再开发','产品经理/开发者',''],
 ['只讨论产品方案，不开发新功能','产品经理','02'],
 ['帮我优化一个查询语句','开发者',''],
 ['评审这个原型，先别改','产品经理','04'],
 ['原型设计','产品经理','03'],
 ['按定稿改原型代码并跑测试','开发者',''],
 ['修复登录页面的 bug','开发者',''],
 ['代码评审，别改文件','开发者',''],
 ['开发接口并写单元测试','开发者',''],
 ['做原型','开发者',''],
 ['先分析需求，再写代码','产品经理/开发者','01'],
 ['先梳理权限规则，再按结论实现','产品经理/开发者',''],
 ['评审交互原型，不要开发','产品经理','04'],
 ['作为产品经理，分析需求，先别写代码','产品经理','01'],
 ['以开发者身份看这份 PRD','开发者',''],
 ['帮我翻译这句话','',''],
 ['为什么代码报错，不改文件','开发者',''],
 ['按已确认方案实现筛选','开发者','']
]
for(const [task,stages,ids] of roleCases){
 const result=route(base,task)
 assert.equal(result.stages.join('/'),stages,task)
 assert.equal(result.role,result.stages[0]||null,task)
 assert.equal(result.flows.join(','),ids,task)
 if(result.role)assert(result.files.some(f=>f.endsWith('01-通用工作原则.md')),task)
 if(result.role==='开发者')assert(!result.files.some(f=>f.includes('Product-Manager')),task)
 assert.deepEqual(result.missing||[],[],task)
}
assert.match(route(base,'分析代码报错，不改文件').mode,/只读/)
const common=files.filter(p=>p.startsWith('00-Common'+path.sep)&&p.endsWith('.md'))
assert.equal(common.length,4)
for(const file of files.filter(f=>f.endsWith('.md'))){
 const doc=fs.readFileSync(path.join(base,file),'utf8')
 for(const [,link] of doc.matchAll(/\]\(([^)]+)\)/g)){
  if(/^https?:/.test(link))continue
  const [target,anchor]=link.split('#')
  const p=target?path.resolve(base,path.dirname(file),target):path.join(base,file)
  checkFile(p)
  if(anchor)assert(fs.readFileSync(p,'utf8').split(/\r?\n/).some(l=>/^#+ /.test(l)&&l.replace(/^#+ /,'')===anchor),file+' -> '+link)
 }
 assert(!/PM-Agent-System|PM-Products|00-Core\/|C:[\\/]+Users/i.test(doc),file)
}
for(const r of routes)assert(r.read.every(p=>!p.includes('01-Roles/Developer/')),r.path)
for(const [task] of [...cases,...roleCases]){
 const result=route(base,task)
 if(!result.role){assert.equal(result.files.length,0);continue}
 const wrong=result.role==='产品经理'?'Developer':'Product-Manager'
 for(const f of [...result.files,...result.optional]){
  checkFile(f)
  assert(!f.split(path.sep).includes(wrong),task+' '+f)
 }
 assert(result.files.some(f=>f.endsWith(result.role+'工作原则.md')),task)
}
assert(route(base,'交接给 CC1 改代码').files.some(f=>f.endsWith('04-多智能体协作规范.md')))
assert(route(base,'继续上次需求分析').files.some(f=>f.endsWith('03-任务执行规范.md')))
assert.equal(route(base,'按需求分析','开发者').role,'开发者')
assert.equal(route(base,'调试代码').files.length,4)
assert.equal(route(base,'分析需求').files.length,5)
const qa=fs.readFileSync(path.join(base,'01-Roles/Product-Manager/Checklists/质量检查.md'),'utf8')
const qaBlocks=qa.split('## 需求完整性检查')
assert.equal(qaBlocks.length,2)
assert.equal((qaBlocks[0].match(/- \[ \]/g)||[]).length,16)
const recognitionChecks=qaBlocks[1].split('\n## ')[0]
assert.equal((recognitionChecks.match(/- \[ \]/g)||[]).length,5)
assert(recognitionChecks.includes('误拆')&&recognitionChecks.includes('本人确认'))
const gateCases=[['先做需求识别，再做功能设计',true],['重要需求，直接做功能设计',true],['功能设计，修正按钮错字',true],['功能设计，调整已确认的权限范围',true],['修复代码',false],['需求识别',true]]
const gateRef=routes[0].path+'#进入功能设计前的确认'
for(const [task,needed] of gateCases)assert.equal(route(base,task).designGate,needed?gateRef:null,task)
const recognition=fs.readFileSync(path.join(base,routes[0].path),'utf8')
assert(recognition.includes('已定稿')&&!recognition.includes('讨论稿'))
for(const heading of ['需求澄清','价值与优先级','需求追溯','需求独立判断','隐性需求挖掘'])assert(recognition.includes('### '+heading),heading)
for(const item of ['P0','P1','P2','P3','轻量','标准','深度','本人','/grill-me'])assert(recognition.includes(item),item)
assert(recognition.includes('### 进入功能设计前的确认'))
for(const f of [pm+'AGENTS.md',routes[1].path])assert(fs.readFileSync(path.join(base,f),'utf8').includes(path.basename(gateRef)))
const template=fs.readFileSync(path.join(base,pm+'Templates/需求识别模板.md'),'utf8')
assert.deepEqual(template.match(/^## .+$/gm),['## 01 需求结论','## 02 需求分析','## 03 需求清单','## 04 需求范围与成功标准','## 05 待确认事项'])
const core=template.split('## 01 需求结论')[1].split('## 02')[0]
assert.deepEqual([...core.matchAll(/^- \*\*(.+?)\*\*/gm)].map(m=>m[1]),['需求是什么','为什么认定是这个需求','是否值得做'])
assert(template.includes('| 需求编号 | 核心需求 | 必要条件与约束 |'))
for(const k of ['不预设需求数量','单独取舍','单独验证','默认不另编号','不新增功能','方向变更','明确确认需求和范围'])assert(recognition.includes(k),k)
for(const link of fs.readFileSync(path.join(base,pm+'AGENTS.md'),'utf8').matchAll(/01-需求识别\.md#([^)]+)/g))assert(recognition.includes('### '+link[1]),link[1])
const diagramCases=[
 ['功能架构设计','产品架构设计'],['功能入口设计','信息架构设计'],['功能入口 XMind','信息架构设计'],
 ['设计功能架构和功能入口','产品架构设计','信息架构设计']
]
for(const [task,...wanted] of diagramCases){
 const o=route(base,task)
 assert.equal(o.role,'产品经理',task)
 assert.deepEqual(o.flows,['02'],task)
 assert(o.designGate,task)
 for(const name of wanted)assert([...o.files,...o.optional].some(f=>f.endsWith(name+'.md')),task+name)
}
const laterDiagram=route(base,'先做需求识别，再做功能入口设计')
assert.deepEqual(laterDiagram.flows,['01'])
assert.deepEqual(laterDiagram.nextFlows,['02'])
assert(!laterDiagram.files.some(f=>f.endsWith('信息架构设计.md')))
const archText=fs.readFileSync(path.join(base,pm+'Methods/产品架构设计.md'),'utf8')
for(const item of ['drawio-skill','业务架构','逻辑架构','数据架构','.drawio'])assert(archText.includes(item),item)
assert(fs.readFileSync(path.join(base,pm+'Methods/信息架构设计.md'),'utf8').includes('XMind'))
const businessFigures=['业务流程图','泳道图','状态流转图','状态转换图','决策表','对象关系图']
for(const figure of businessFigures){
 const result=route(base,'请生成'+figure)
 assert.deepEqual(result.flows,['02'],figure)
 assert.deepEqual(result.methods,['业务逻辑设计'],figure)
 assert(result.designGate,figure)
 assert.deepEqual(result.missing,[],figure)
}
assert.deepEqual(route(base,'分析业务流程').methods,['用户与业务场景分析'])
assert.deepEqual(route(base,'先做需求识别，再画业务流程图').flows,['01'])
assert(!route(base,'简单查询功能设计').methods.includes('业务逻辑设计'))
const bizText=fs.readFileSync(path.join(base,pm+'Methods/业务逻辑设计.md'),'utf8')
for(const term of ['按需生成业务图表','业务流程图','泳道图','状态流转图','决策表','对象关系图','drawio-skill','功能架构.drawio','无需额外绘图'])assert(bizText.includes(term),term)
assert(fs.readFileSync(path.join(base,routes[1].path),'utf8').includes('业务逻辑设计.md#按需生成业务图表'))
const designText=fs.readFileSync(path.join(base,routes[1].path),'utf8')
const designScope=designText.split('## 已确认的方案边界')[1].split('## 已确认的图示交付要求')[0]
for(const term of ['现有架构','只追查直接影响','创新思维默认开启','AI 原生思维默认关闭'])assert(designScope.includes(term),term)
for(const p of ['AGENTS.md','Methods/产品方案探索.md'])assert(fs.readFileSync(path.join(base,pm+p),'utf8').includes('02-功能设计.md#已确认的方案边界'),p)
const designModes=[['功能设计',false],['开启创新思维，功能设计',false],['AI 天眼功能设计',false],['开启 AI 原生思维，功能设计',true],['关闭 AI 原生思维，功能设计',false]]
for(const [task,enabled] of designModes){
 const out=route(base,task)
 assert.equal(out.aiNative,enabled,task)
 assert.deepEqual(out.flows,['02'],task)
}
const samplePath='02-Shared/样例数据准备规范.md'
checkFile(path.join(base,samplePath))
const sampleCases=[['功能设计',true],['讨论原型实现',true],['产品评审',true],['准备样例数据',true],['实现原型',true],['需求识别',false],['调试代码',false]]
for(const [task,want] of sampleCases){
 const out=route(base,task)
 assert.equal(out.optional.filter(f=>f===path.join(base,samplePath)).length,want?1:0,task)
}
for(const level of ['L1 局部调整','L2 常规功能','L3 复杂功能','L4 核心能力','何时停止'])assert(designText.includes(level),level)
const sampleText=fs.readFileSync(path.join(base,samplePath),'utf8')
for(const item of ['功能设计阶段','原型实现阶段','评审与复验','主要业务类型','样例编号','重置','异常','关联对象'])assert(sampleText.includes(item),item)
assert.equal(files.filter(f=>path.basename(f)==='样例数据准备规范.md').length,1)
const sharedDesign=shared+'通用交付模板/功能设计方案模板.md'
const designTemplate=fs.readFileSync(path.join(base,sharedDesign),'utf8')
for(const h of ['## 第一部分　概要设计','## 第二部分　详细设计','待开发阶段补充'])assert(designTemplate.includes(h),h)
assert(designText.includes('已定稿')&&designText.includes('重要功能在概要设计时集中确认一次')&&!designText.includes('讨论稿'))
assert(designText.includes('无需等待详细设计')&&designText.includes('重大变化或偏离已确认方向'))
const phaseCases=[
 ['编写概要设计','产品经理','02',true],['写产品概要设计','产品经理','02',true],
 ['编写详细设计','开发者','',true],['功能详细设计','开发者','',true],['进入开发阶段，续写详细设计','开发者','',true],
 ['先完成概要设计，再写详细设计','产品经理','02',true],['只讨论原型实现','产品经理','03',false],
 ['按已确认方案实现原型','开发者','',false],['只做概要设计，不做详细设计','产品经理','02',true]
]
for(const [task,role,id,useTemplate] of phaseCases){
 const o=route(base,task)
 assert.equal(o.role,role,task)
 assert.equal(o.flows.join(','),id,task)
 assert.equal(o.optional.includes(path.join(base,sharedDesign)),useTemplate,task)
}
assert.deepEqual(route(base,'先完成概要设计，再写详细设计').stages,['产品经理','开发者'])
assert.equal(route(base,'功能详细设计','产品经理').role,'产品经理')
assert(route(base,'写详细设计').mode.includes('不自动编码'))
const uiCases=[['新增列表页面',true],['给老产品增加筛选',true],['修复页面样式',true],['调整深色主题',true],['设计系统',true],['评审原型',true],['讨论交互设计',true],['UI 走查',true],['需求识别',false],['修复后端接口',false],['调试代码',false],['只分析需求，不做页面',false]]
for(const [task,yes] of uiCases){
 const out=route(base,task)
 assert.equal(Boolean(out.uiDesign),yes,task)
 if(yes){
  assert.deepEqual(out.uiDesign.skills,['bbfe-qax-dsh','ui-ux-pro-max'])
  assert.equal(out.uiDesign.productSpec,null)
  assert(out.optional.includes(path.join(base,'02-Shared/UI设计规范.md')))
 }
}
assert(qa.includes('## UI设计检查'))
const uiText=fs.readFileSync(path.join(base,'02-Shared/UI设计规范.md'),'utf8')
for(const key of ['老产品新增功能必须与原产品一致','独立维护','bbfe-qax-dsh','ui-ux-pro-max'])assert(uiText.includes(key))
const interactionCases=[['交互设计',true],['用户任务走查',true],['优化列表筛选',true],['修复筛选代码',true],['批量操作',true],['评审原型',true],['连续操作',true],['调整主题配色',false],['只分析需求，不做页面',false],['调试代码',false],['纯后端接口开发',false]]
for(const [task,expected] of interactionCases){
 const out=route(base,task)
 assert.equal([...out.files,...out.optional].includes(path.join(base,'02-Shared/交互设计规范.md')),expected,task)
 assert.equal(out.interactionSpec,null)
}
const ix=fs.readFileSync(path.join(base,'02-Shared/交互设计规范.md'),'utf8')
assert.equal(ix.match(/^## /gm).length,7)
for(const term of ['已定稿','跨页','连续任务','认知','误操作','实际运行环境','用户任务走查','复杂场景'])assert(ix.includes(term),term)
// 同一组任务覆盖只读、跨阶段顺序、共享方法、非当前阶段的加载边界。
const devAnalysis=path.join(base,'01-Roles/Developer/Workflows/01-需求理解与工程分析.md')
const developerCases=[
 ['需求理解与工程分析','开发者','files'],
 ['只讨论工程分析，不改代码','开发者','files'],
 ['分析现有工程，再实现功能','开发者','files'],
 ['修复登录故障','开发者','optional'],
 ['写详细设计','开发者','optional'],
 ['只分析需求，不做工程分析','产品经理',''],
 ['需求变更影响分析','产品经理',''],
 ['作为产品经理，讨论工程分析','产品经理',''],
 ['评审原型','产品经理','']
]
for(const [task,role,expected] of developerCases){
 const x=route(base,task)
 assert.equal(x.role,role,task)
 for(const list of ['files','optional'])assert.equal(x[list].includes(devAnalysis),expected===list,task)
 if(expected==='files')assert(x.mode.includes('只读')&&x.flows.length===0,task)
}
checkFile(devAnalysis)
const engineeringHandoff=route(base,'先做需求分析，再做工程分析')
assert.deepEqual(engineeringHandoff.stages,['产品经理','开发者'])
assert.deepEqual(engineeringHandoff.flows,['01'])
assert(![...engineeringHandoff.files,...engineeringHandoff.optional].includes(devAnalysis))
const devDesign=path.join(base,'01-Roles/Developer/Workflows/02-技术方案与详细设计.md')
const technicalCases=[
 ['技术方案与详细设计','开发者','files','不自动编码'],
 ['技术选型','开发者','files','不自动编码'],
 ['评审详细设计','开发者','files','只读'],
 ['只讨论技术架构','开发者','files','只读'],
 ['独立技术评审','开发者','files','只读'],
 ['只做工程分析，再写详细设计','开发者','','只读'],
 ['开发一个登录功能','开发者','optional',''],
 ['按已确认方案实现原型','开发者','',''],
 ['产品方案设计','产品经理','',''],
 ['先写概要设计，再做技术选型','产品经理','',''],
 ['只做概要设计，不做详细设计','产品经理','','']
]
for(const [task,role,list,mode] of technicalCases){
 const x=route(base,task)
 assert.equal(x.role,role,task)
 for(const k of ['files','optional'])assert.equal(x[k].includes(devDesign),list===k,task)
 if(mode)assert(x.mode.includes(mode),task)
 if(list==='files')assert(x.optional.includes(path.join(base,sharedDesign)),task)
}
assert.deepEqual(route(base,'先写概要设计，再做技术选型').stages,['产品经理','开发者'])
const devSpec=fs.readFileSync(devDesign,'utf8')
for(const [level,independent] of [['L1',false],['L2',false],['L3',true],['L4',true]]){
 const row=devSpec.split(/\r?\n/).find(s=>s.startsWith('| '+level+' '))
 assert(row&&row.includes('自审')&&row.includes('独立技术评审')===independent,level)
}
const devCoding=path.join(base,'01-Roles/Developer/Workflows/03-编码实现.md')
const codingCases=[
 ['编码实现','files'],['按定稿实现筛选','files'],['开发一个登录功能','files'],
 ['修复登录故障','files'],['按已确认方案实现原型','optional'],['做原型','optional'],
 ['代码评审，先别改',''],['只读诊断报错',''],['写详细设计',''],
 ['只分析故障，不改代码',''],['先做工程分析，再实现功能',''],
 ['先分析需求，再写代码',''],['只讨论产品方案，别开发',''],
 ['跑单元测试',''],['调试代码','']
]
for(const [task,list] of codingCases){
 const x=route(base,task)
 for(const k of ['files','optional'])assert.equal(x[k].includes(devCoding),k===list,task)
 if(list)assert.equal(x.role,'开发者',task)
 if(list==='optional')assert(x.optional.some(p=>p.endsWith('原型实现规范.md')),task)
}
checkFile(devCoding)
const devVerification=path.join(base,'01-Roles/Developer/Workflows/04-测试验证.md')
const verificationCases=[
 ['测试验证','开发者','files'],['执行独立测试','开发者','files'],
 ['跑单元测试','开发者','files'],['回归测试','开发者','files'],
 ['给本次版本生成测试报告','开发者','files'],['做接口测试','开发者','files'],
 ['只讨论测试验证','开发者','files'],['跑测试，不改代码','开发者','files'],
 ['修复登录故障','开发者','optional'],['开发接口并写单元测试','开发者','optional'],
 ['按定稿改原型代码并跑测试','开发者',''],['验收原型','产品经理',''],
 ['写验收标准','产品经理',''],['评审代码','开发者',''],
 ['只做工程分析，不跑测试','开发者',''],['先分析需求，再做测试验证','产品经理','']
]
for(const [task,role,list] of verificationCases){
 const x=route(base,task)
 assert.equal(x.role,role,task)
 for(const key of ['files','optional'])assert.equal(x[key].includes(devVerification),list===key,task)
}
assert.deepEqual(route(base,'先分析需求，再做测试验证').stages,['产品经理','开发者'])
assert(route(base,'执行独立测试').files.some(p=>p.endsWith('04-多智能体协作规范.md')))
assert(route(base,'只讨论测试验证').mode.includes('只读'))
const verificationDoc=fs.readFileSync(devVerification,'utf8')
for(const level of ['L1','L2','L3','L4']){
 const row=verificationDoc.split(/\r?\n/).find(s=>s.startsWith('| '+level+' '))
 assert(row&&row.includes('自测')&&row.includes('独立测试')===(level!=='L1'),level)
}
for(const term of ['未验证','待独立测试','独立复验','实际验证证据','正式测试报告'])assert(verificationDoc.includes(term),term)
const devReview=path.join(base,'01-Roles/Developer/Workflows/05-代码评审.md')
const codeReviewCases=[
 '代码评审','评审这次修改的代码','独立代码评审','代码审查','Code Review',
 '审查测试用例的代码','评审 PR #23','PR review','复核代码','评审原型代码'
]
for(const task of codeReviewCases){
 const x=route(base,task)
 assert.equal(x.role,'开发者',task)
 assert(x.mode.includes('只读')&&x.files.includes(devReview),task)
 assert(x.files.some(p=>p.endsWith('评审与反馈规范.md')),task)
 assert(!x.files.some(p=>/03-编码实现|04-测试验证/.test(p)),task)
}
const otherReviewCases=[
 ['技术评审','开发者'],['评审技术方案','开发者'],['独立测试','开发者'],
 ['产品评审','产品经理'],['评审 PRD','产品经理'],['评审原型','产品经理'],
 ['先做需求分析，再评审代码','产品经理'],['修复接口，不做代码评审','开发者'],
 ['先跑测试，再做代码评审','开发者'],['先做代码影响分析','开发者']
]
for(const [task,role] of otherReviewCases){
 const x=route(base,task)
 assert.equal(x.role,role,task)
 assert(!x.files.includes(devReview)&&!x.optional.includes(devReview),task)
}
assert.deepEqual(route(base,'先做需求分析，再评审代码').stages,['产品经理','开发者'])
assert(route(base,'独立代码评审').files.some(p=>p.endsWith('04-多智能体协作规范.md')))
const reviewText=fs.readFileSync(devReview,'utf8')
for(const level of ['L1','L2','L3','L4']){
 const row=reviewText.split(/\r?\n/).find(s=>s.startsWith('| '+level+' '))
 assert(row&&row.includes('自审')&&row.includes('独立评审')===(level!=='L1'),level)
}
const devDelivery=path.join(base,'01-Roles/Developer/Workflows/06-交付与版本管理.md')
const deliveryCases=[
 '交付与版本管理','本地提交但不推送','提交本次修改','推送代码到远程仓库','合并分支',
 '部署到测试环境','发布到生产环境','生成版本变更记录','仅出回退方案，不部署',
 '只写发布说明','只检查 Git 状态','交付版本','git push','发布新版本','版本回滚'
]
for(const task of deliveryCases){
 const x=route(base,task)
 assert.equal(x.role,'开发者',task)
 assert.deepEqual(x.files.filter(f=>f.includes('Workflows')),[devDelivery],task)
 assert(!x.uiDesign&&!x.missing.length,task)
}
assert(route(base,'只检查 Git 状态').mode.includes('只读'))
assert(route(base,'只写发布说明').mode.includes('不自动提交'))
assert(route(base,'仅出回退方案，不部署').mode.includes('不自动提交'))
const deliveryBoundaries=[
 ['交付原型','产品经理','03'],['设计定稿','产品经理','05'],['只写 PRD，不提交代码','产品经理','05'],
 ['先做需求分析，再部署到测试环境','产品经理/开发者','01'],['修复后验收原型','开发者/产品经理',''],
 ['先跑测试，再交付版本','开发者',''],['只讨论产品版本规划','产品经理',''],
 ['版本管理功能设计','产品经理','02'],['分析需求，不要提交也不要部署','产品经理','01'],
 ['评审 PRD，不提交代码','产品经理','04'],['先修复代码，再提交代码','开发者',''],
 ['代码评审，不合并分支','开发者',''],['验收原型，暂不发布版本','产品经理','03']
]
for(const [task,roles,id] of deliveryBoundaries){
 const x=route(base,task)
 assert.equal(x.stages.join('/'),roles,task)
 assert.equal(x.flows.join(','),id,task)
 assert(![...x.files,...x.optional].includes(devDelivery),task)
}
assert(route(base,'修复后验收原型').files.includes(devCoding))
assert(route(base,'独立技术评审').files.some(p=>p.endsWith('04-多智能体协作规范.md')))
const deliveryDoc=fs.readFileSync(devDelivery,'utf8')
for(const key of ['已定稿','已实现','已自测','已独立测试','已评审','已提交','已推送','已部署','已交付','明确授权','技术债务','数据恢复','L1','L2','L3','L4'])assert(deliveryDoc.includes(key),key)
assert(!route(base,'写验收标准，不写代码').mode.includes('只读'))
assert(route(base,'只写发布说明，不改代码').mode.includes('不自动提交'))
assert(route(base,'写 PRD，不改文件').mode.includes('只读'))
const devFlows=[devAnalysis,devDesign,devCoding,devVerification,devReview,devDelivery]
const devEntry=fs.readFileSync(path.join(base,'01-Roles/Developer/AGENTS.md'),'utf8')
for(const file of devFlows)assert(devEntry.includes('Workflows/'+path.basename(file)),file)
const auditCases=[
 ['先做原型，再评审原型','开发者/产品经理','',''],
 ['先做功能设计，再做原型设计','产品经理','02','03'],
 ['功能设计完成后再做原型验证','产品经理','02','03'],
 ['先写验收标准，再验收原型','产品经理','05','03'],
 ['先编写 PRD，再做功能设计','产品经理','05','02'],
 ['先做功能设计，再编写 PRD，最后产品评审','产品经理','02','05,04'],
 ['先写PRD，再设计原型页面','产品经理','05','03'],
 ['先写PRD，再做产品评审','产品经理','05','04'],
 ['仅修改原型文案','开发者','',''],
 ['先分析需求，再评审原型','产品经理','01','04'],
 ['评审原型，不改代码','产品经理','04',''],
 ['仅做需求拆解','产品经理','01',''],
 ['修复数据库连接','开发者','',''],
 ['先写PRD，再验收原型，再做产品评审','产品经理','05','03,04']
]
for(const [task,roles,id,next] of auditCases){
 const x=route(base,task)
 assert.equal(x.stages.join('/'),roles,task)
 assert.equal(x.flows.join(','),id,task)
 assert.equal(x.nextFlows.join(','),next,task)
 if(next)assert(!x.uiDesign,task)
}
for(const task of new Set([...cases,...auditCases,...roleCases,...reviewCases,...finalCases].map(c=>c[0]))){
 const x=route(base,task),list=[...x.files,...x.optional]
 assert.equal(new Set(list).size,list.length,task)
 for(const p of list)checkFile(p)
}
assert(!route(base,'先写PRD，再做产品评审').mode.includes('只读'))
assert(!route(base,'只拆解需求').optional.some(p=>p.includes('模板')))
assert(!route(base,'写 PRD').optional.some(p=>p.includes('复盘模板')))
assert(!route(base,'只做复盘').optional.some(p=>p.includes('PRD模板')))
assert(!route(base,'分析需求，不允许提问').exploration.channels.includes('提交者访谈'))
assert(route(base,'信息架构设计').designGate)
assert.equal(route(base,'只讲原型工程规范，不做页面').uiDesign,null)
assert(route(base,'按已确认方案实现原型').optional.some(p=>p.endsWith('原型实现规范.md')))
assert(prototypeDoc.includes('用户确认当前预览方向后')&&prototypeDoc.includes('独立复验'))
assert(reviewDoc.includes('三次评审')&&reviewDoc.includes('自评不降低验收要求'))
assert(finalDoc.includes('明确确认最终版本与范围')&&finalDoc.includes('不标为已定稿'))
assert(route(base,'交互设计').files.includes(path.join(base,shared+'交互设计规范.md')))
assert(route(base,'修改按钮文案').files.includes(path.join(base,shared+'文案规范.md')))
assert(!route(base,'修复数据库连接').optional.some(p=>p.includes('数据展示')))
const seen=new Set()
for(const [key,roots] of Object.entries(registry)){
 checkFile(path.join(products,key,'AGENTS.md'))
 for(const p of roots){
  const spec=path.join(products,key,'Common/设计规范/UI设计规范.md')
  for(const task of ['设计列表页面','修改原型页面','评审原型']){
   const check=route(p+'/sub',task)
   const ixSpec=path.join(products,key,'Common/设计规范/交互设计规范.md')
   assert.equal(check.interactionSpec,ixSpec)
   assert.deepEqual(check.files.filter(f=>f.startsWith(products+path.sep)&&f.endsWith('交互设计规范.md')),[ixSpec])
   assert.equal(check.uiDesign.productSpec,spec)
   assert.deepEqual(check.files.filter(f=>f.startsWith(products+path.sep)&&f.endsWith('UI设计规范.md')),[spec])
   assert.deepEqual(check.missing,[])
  }
  assert(!route(p+'/sub','调试代码').files.includes(spec))
  const normalized=path.resolve(p).toLowerCase()
  assert(!seen.has(normalized),p);seen.add(normalized)
  assert.equal(match(p+'/sub')?.name,key,p)
  for(const task of ['分析需求','修复代码']){
   const found=route(p+'/sub',task);assert.equal(found.product?.name,key,p);assert.deepEqual(found.missing,[],p)
  }
  assert.notEqual(match(p+'-unregistered')?.root,p,p)
  if(process.argv.includes('--local'))assert.ok(fs.statSync(p).isDirectory(),p)
 }
}
if(process.argv.includes('--local'))assert.ok(seen.size,'本地映射为空')
console.log(JSON.stringify({status:'PASS',files:files.length,workflows:routes.length,developerWorkflows:devFlows.length,deliveryCases:deliveryCases.length+deliveryBoundaries.length,methods:methods.length,auditCases:auditCases.length,developerCases:developerCases.length,technicalCases:technicalCases.length,codingCases:codingCases.length,verificationCases:verificationCases.length,codeReviewCases:codeReviewCases.length+otherReviewCases.length,diagramCases:diagramCases.length+1,businessFigureCases:businessFigures.length+3,designModeCases:designModes.length,sampleCases:sampleCases.length,phaseCases:phaseCases.length,prototypeChecks:prototypeChecks.length,reviewCases:reviewCases.length,finalCases:finalCases.length,interactionCases:interactionCases.length,uiCases:uiCases.length,gateCases:gateCases.length,taskCases:cases.length,recognitionCases:recognitionCases.length,explorationCases:exploreCases.length,roleCases:roleCases.length,aiCases:aiChecks.length,common:4,products:Object.keys(registry).length,roots:seen.size,local:process.argv.includes('--local')}))
