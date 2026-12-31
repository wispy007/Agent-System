'use strict'
const fs=require('node:fs'), path=require('node:path')
const base=path.resolve(__dirname,'..'), products=path.resolve(base,'../Agent-Projects')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const {workflows:routes,methods}=read(path.join(base,'01-Roles/Product-Manager/routes.json'))
const regfile=path.join(products,'registry.json')
const registry=fs.existsSync(regfile)?read(regfile):{}
function match(cwd){
 const win=/^[A-Za-z]:[\\/]/.test(cwd), lib=win?path.win32:path
 const normalize=x=>win?lib.resolve(x).toLowerCase():lib.resolve(x)
 const here=normalize(cwd)
 let best=null
 for(const [name,roots] of Object.entries(registry)){
  if(!/^[^/\\:]+$/.test(name)||['.','..'].includes(name))throw Error('非法产品名')
  for(const root of roots){
   if(!lib.isAbsolute(root))continue
   const abs=normalize(root),rel=lib.relative(abs,here)
   if(rel==='..'||rel.startsWith('..'+lib.sep)||lib.isAbsolute(rel))continue
   if(!best||abs.length>best.root.length)best={name,root,entry:path.join(products,name,'AGENTS.md')}
  }
 }
 return best
}
// 仅提供阅读建议。角色不能替代用户授权，明确限定优先于关键词。
// 只认明确指令。每次调用独立，不把项目名、讨论或引用当作开关。
function aiNativeChoice(task,flag){
 if(flag!==undefined&&!['on','off'].includes(flag))throw Error('--ai-native 仅接受 on 或 off')
 const text=task.replace(/「[^」]*」|“[^”]*”|『[^』]*』|"[^"]*"|\x60[^\x60]*\x60/g,'')
 let choice
 for(const part of text.split(/[，,。！!；;\n]/)){
  const hit=part.trim().match(/^(?:(?:这次|本次|这次任务|本次任务|当前任务|此次|现在|本轮|本需求|请|帮我|为本次任务|在本次任务中|只|先|给我|使用产品经理角色)\s*)*(开启|启用|打开|关闭|禁用|停用|别开|不开启|不启用|不要开启|不要启用|无需开启|无需启用)\s*AI\s*原生思维(?:模式|开关)?\s*$/i)
  if(hit)choice=['开启','启用','打开'].includes(hit[1])
 }
 if(flag==='off'||choice===false)return false
 return flag==='on'||choice===true
}
function route(cwd,task,override,flag){
 const requested=aiNativeChoice(task,flag)
 const pm='产品经理',dev='开发者'
 const explicit=override||task.match(/(?:当前角色[：:]?|以|从|作为|担任|扮演|切换到|切换为|^)\s*(产品经理|开发者)(?:角色|身份|视角|模式|[：:，,。\s]|$)/)?.[1]
 const scope=task.replace(/(?:先别|不要|不用|无需|暂不|不做|(?<!识|区|特|分|类|鉴)别|不改|禁止|不写|不开发|不(?:提交|推送|合并|部署|上线|发布|回退|回滚|执行))[^，。；,;！\n]*/g,'')
 // “不写代码”限制实施，不能取消同句明确要求的文档。
 const boundary=/(?:写|编写|起草|准备|生成|补充|更新|整理).{0,12}(?:PRD|验收标准|发布说明|交付说明|部署说明|技术方案|详细设计|回退方案)/i.test(scope)?task.replace(/(?:不要|别|不|禁止)(?:改|写|动)代码/g,''):task
 const readOnly=/只讲|仅讲|(?:仅|只)(?:读|评审|讨论|分析|给|看|诊断|提建议|做分析)|(?:不要|别|不|禁止)(?:改|写|开发|实现|动)|先讨论/.test(boundary)
 const engineering=/修改原型|代码|编码|(?:编写|开发|实现|重构|修复|修改|优化|新增|添加|写).{0,10}(?:程序|函数|方法|组件|接口|单测|测试用例|数据库|脚本|模块|代码|算法|仓库|查询语句)|(?:实现|开发)(?:一个|这个|该|此|新的|新)?(?:新功能|功能|页面|模块)|(?:实现|开发)一个.{1,12}功能|工程实现|重构代码|代码重构|重构模块|重构接口|修复|调试|排查|报错|故障|开发接口|实现接口|接口实现|技术方案|技术架构|单元测试|自动化测试|跑测试|跑回归|构建|编译|写个?脚本|改原型|实现原型|开发原型|原型开发|做原型(?!设计|验证|验收|评审|复验|交付|方案|规格)|搭建原型|按.{0,12}(?:定稿|方案|规格).{0,12}(?:改|实现|开发)|bug|debug|code review/i
 const steps=scope.split(/然后|之后|随后|最后(?=做|写|编写|输出|评审|产品评审|验收|定稿)|再(?!次|现|试)|并且|并(?=写|输出|设计|分析|评审|拆解|验收|开发|实现|改代码)|后[，,]?(?=从用户视角|做产品评审|评审原型|验收原型|写PRD|验收流程|提交代码|推送代码|部署到|交付版本)/).filter(s=>s.trim())
 const focus=steps[0]||scope
 const behavior=/交互|操作路径|任务走查|导航跳转|分页选择|批量操作|连续操作|表单校验|返回行为|误操作|撤销操作/.test(focus)&&!/纯后端|仅后端|后端接口|非视觉脚本/.test(focus)
 const hasUI=behavior||/页面|原型|界面|布局|排版|视觉|样式|配色|图标|字体|主题|筛选|弹窗|表单|图表|抽屉|交互设计|设计系统|响应式|UI(?![a-z])/i.test(focus)&&!/(?:纯后端|仅后端|只改后端|后端接口|非视觉脚本)/.test(focus)
 const sampleTask=/样例数据|业务样例|演示数据|模拟数据/.test(focus)
 const productIntent=/需求|规则|产品|设计|交互|业务|方案|场景|竞品|原型|PRD/i.test(focus)&&!/代码评审|技术方案|技术设计|接口实现|修复|调试|报错/i.test(focus)
 const reviewTask=/代码(?:的)?(?:独立)?(?:评审|审查|复核)|(?:评审|审查|复核).{0,12}(?:代码|\bPR\b|合并请求)|\b(?:code|pr)\s+review\b|\bPR\b\s*(?:评审|审查)/i
 const codeReview=reviewTask.test(focus)
 const pmReview=!codeReview&&/(评审|验收|走查|复核|审查).{0,8}(原型|产品|需求|页面|交互)|(?:原型|产品|需求|页面|交互).{0,5}(评审|验收|走查)/.test(focus)&&!/代码/.test(focus)
 const designOnly=/产品方案|业务方案|交互方案|设计方案|只讨论|只做需求分析/.test(focus)&&!/代码|编码|调试|报错|技术方案/.test(focus)
 const discussion=/讨论|先别|只看|先梳理|先拆解/.test(focus)
 const planOnly=/需求识别|识别需求|需求拆解|拆解|拆分需求|产品方案|用户需求|需求分析|需求清单|业务场景|原型设计|设计原型|产品评审|需求评审/.test(focus)&&!/按.{0,10}(?:方案|定稿|设计).{0,6}(?:改|实现|编码|修复)|修复|编写代码/.test(focus)
 const detailDesign=/详细设计/.test(focus)&&!/概要设计|需求识别|原型设计|设计原型|产品评审|原型实现/.test(focus)
 const designTask=/技术方案|技术架构|技术选型|技术评审|依赖选型|非功能性(?:需求|要求)设计/
 const technicalDesign=detailDesign||designTask.test(focus)
 const analysisTask=/工程分析|分析(?:当前|现有|这个|该)?工程|开发前分析|分析(?:代码|工程)影响/
 const engineeringAnalysis=analysisTask.test(focus)
 const testTask=/测试验证|独立测试|测试报告|测试用例|(?:单元|接口|集成|功能|端到端|回归|自动化|性能|安全|兼容性|数据一致性|边界|异常)测试|跑回归|(?:执行|运行|进行|跑)测试/
 const testing=testTask.test(focus)&&!codeReview&&!/原型/.test(focus)
 // 版本动作与产品规格、原型交付分别识别。路由仅选规则，不授予 Git 或部署权限。
 const gitTask=/本地提交|提交(?:本次|当前|这次|本地)?(?:修改|改动|变更|代码)|(?:创建|切换|删除|合并|推送)(?:当前|本地|远程|到)?(?:主|开发|功能)?分支|推送(?:代码|远程|(?:到|至)\s*(?:远程|仓库|origin|github|gitlab))|合并(?:到|至)(?:主分支|main|master)|打版本标签|git\s*(?:(?:status|commit|push|merge|tag|revert)\b|状态|提交|推送|分支|标签|版本)/i
 const deliveryDocs=/(?:发布|发版|上线|部署|版本交付)说明|(?:部署|回退|回滚|上线|发布)(?:计划|方案|步骤|清单)|版本变更记录/
 const releaseTask=/版本交付|交付版本|工程交付|交付(?:代码|构建产物|软件包)|版本管理(?!功能|页面|模块|需求|设计)|(?:发布|部署|回滚|回退)(?:到|至|生产环境|测试环境|版本|服务|应用)|上线生产|版本回退|版本回滚|发布新版本|(?:^|请|帮我)(?:发版|部署|上线|回滚|提交并推送)$/
 const isDelivery=s=>[gitTask,deliveryDocs,releaseTask].some(re=>re.test(s))&&!/(?:原型|设计|PRD|需求文档)交付|交付(?:原型|设计稿|PRD)|产品版本规划|功能设计|需求分析|需求识别|设计(?:一个|版本管理)|评审原型/i.test(s)
 const delivery=isDelivery(focus)&&!codeReview&&!engineeringAnalysis&&!technicalDesign&&!testing&&!/修复|重构|编写代码|修改代码|实现功能/.test(focus)
 const developer=explicit===dev||(!explicit&&!pmReview&&(codeReview||delivery||engineeringAnalysis||technicalDesign||(testing&&!planOnly)||(!designOnly&&!planOnly&&engineering.test(focus))))
 const handoff=!explicit&&!readOnly&&steps.length>1
 const mixed=handoff&&!developer&&productIntent&&steps.slice(1).some(s=>isDelivery(s)||reviewTask.test(s)||analysisTask.test(s)||designTask.test(s)||testTask.test(s)||engineering.test(s)||/详细设计|^(?:按.{0,14})?(?:实现|编码|开发|修复)/.test(s))
 const reverse=handoff&&developer&&steps.slice(1).some(s=>/业务验收|验收流程|评审产品|产品评审|评审原型|验收原型|写\s*PRD|用户视角/i.test(s))
 const copyOnly=/文案|提示语|错误提示/.test(focus)&&!hasUI
 // 验收标准是交付物。剔除名词后，再判断是否明确要求验收或评审。
 const matchesTask=(r,text)=>{
  const subject=['03','04'].includes(r.id)?text.replace(/验收标准/g,''):text
  return r.triggers.some(k=>subject.toLowerCase().includes(k.toLowerCase()))
 }
 const hits=r=>matchesTask(r,focus)
 const pending=developer?[]:routes.filter(hits)
 const matched=developer?[]:methods.filter(hits)
 const role=explicit||(developer?dev:requested||mixed||pmReview||pending.length||matched.length||productIntent||sampleTask||hasUI||copyOnly?pm:null)
 const stages=reverse?[dev,pm]:mixed?[pm,dev]:role?[role]:[]
 if(!role)return {role,interactionSpec:null,uiDesign:null,aiNative:false,exploration:null,designGate:null,stages,mode:'无匹配，按用户意图判断',flows:[],nextFlows:[],methods:[],files:[],optional:[],checkSections:[],product:null,missing:[]}
 const folder=developer?'01-Roles/Developer/':'01-Roles/Product-Manager/'
 const files=['AGENTS.md','00-Common/01-通用工作原则.md',folder+'AGENTS.md',folder+role+'工作原则.md']
 const refs=new Set()
 const shared=name=>refs.add('02-Shared/'+name+'规范.md')
 if(stages.length>1)files.push('00-Common/02-角色识别与任务路由.md')
 if(/跨阶段|继续上次|恢复任务|变更影响|接着做|复验/.test(focus))files.push('00-Common/03-任务执行规范.md')
 if(/独立(?:代码|技术|产品)?评审|独立验收|独立测试|交接|派工|其他智能体|AGY|CC[12]|多智能体/.test(focus))files.push('00-Common/04-多智能体协作规范.md')
 if(stages.length>1||/交接/.test(focus))shared('角色交接')
 let active=null,chosenMethods=[],nextFlows=[],recognitionScope=null
 if(developer&&codeReview){
  files.push(folder+'Workflows/05-代码评审.md','02-Shared/评审与反馈规范.md')
  if(/原型/.test(focus))refs.add(folder+'Standards/原型实现规范.md')
 }else if(developer&&delivery){
  files.push(folder+'Workflows/06-交付与版本管理.md')
  if(/变更记录|发布说明|交付文档|版本记录/.test(focus))shared('变更记录')
 }else if(developer){
  const analysis=folder+'Workflows/01-需求理解与工程分析.md'
  if(engineeringAnalysis)files.push(analysis)
  else if(technicalDesign||/开发|实现|编码|修复|修改|调试|排查|故障|重构|改代码|做原型|技术方案|bug/i.test(focus))refs.add(analysis)
  const design=folder+'Workflows/02-技术方案与详细设计.md'
  if(technicalDesign&&!engineeringAnalysis){
   files.push(design)
   refs.add('02-Shared/通用交付模板/功能设计方案模板.md')
  }else if(!engineeringAnalysis&&!/原型/.test(focus)&&/开发|实现|编码|修复|重构|改代码|写代码/.test(focus))refs.add(design)
  if(/原型/.test(focus))refs.add(folder+'Standards/原型实现规范.md')
  const coding=folder+'Workflows/03-编码实现.md'
  const changeCode=/编码实现|写代码|编写代码|改代码|修改|实现|重构|修复|开发(?:一个|这个|该|此|新|功能|页面|模块|接口|原型)|原型开发|做原型|搭建原型|(?:编写|新增|添加|优化|写).{0,10}(?:组件|函数|接口|单测|脚本|模块|查询语句)/.test(focus)
  if(changeCode&&!readOnly&&!discussion&&!engineeringAnalysis&&!technicalDesign&&!/评审|审查|诊断|排查|为什么|分析原因|code review/i.test(focus)){
   if(/原型/.test(focus))refs.add(coding)
   else files.push(coding)
  }
  const verification=folder+'Workflows/04-测试验证.md'
  if(files.includes(coding))refs.add(verification)
  else if(testing&&!engineeringAnalysis&&!technicalDesign)files.push(verification)
 }else{
  const find=id=>routes.find(r=>r.id===id)
  // 逐步判定，后续意图仅用于提示。验收标准、原型验收和产品评审分开处理。
  function stageFor(step){
   const has=id=>matchesTask(find(id),step)
   const action=step.replace(/验收标准/g,'')
   if(/评审|审查|审核/.test(action))return '04'
   if(/(?:验收|验证|复验|交付)(?:这个|当前|该|本次|新的|交互|高保真|新版|这个版本的)?原型|原型(?:的)?(?:独立验收|验收|验证|交付|复验)/.test(action))return '03'
   if(has('04'))return '04'
   if(has('05')&&/PRD|需求文档|定稿|验收标准/i.test(step))return '05'
   if(has('03')&&/原型设计|原型方案|交互原型|设计原型|原型实现/.test(step))return '03'
   return routes.find(r=>matchesTask(r,step))?.id
  }
  active=find(stageFor(focus))||null
  if(!active&&!matched.length&&/需求|客户反馈|画像|工作台/.test(focus))active=find('01')
  const stage=active?.id
  const later=steps.slice(1).map(stageFor)
  nextFlows=[...new Set(later.filter(id=>id&&id!==stage))]
  if(active){
   files.push(active.path)
   for(const p of active.read){
    if(p.endsWith('复盘模板.md')&&!/复盘|沉淀/.test(focus))continue
    if(p.endsWith('PRD模板.md')&&/复盘|沉淀/.test(focus)&&!/PRD|定稿|验收标准|需求文档/i.test(focus))continue
    refs.add(p)
   }
  }
  if(['01','02','03'].includes(stage)&&!readOnly&&!discussion&&!/仅拆解|只拆解|只做拆解|草稿|(?:暂不|不做|不需要|不要|无需)评审/.test(task))refs.add(find('04').path)
  if(stage==='01'){
   const recognition=[focus,...steps.slice(1).filter((_,i)=>later[i]==='01')].join('，')
   const wantsSplit=/拆解|拆分|拆出|列出需求|提取需求|梳理诉求|需求清单/.test(recognition)
   const wantsAnalysis=/需求分析|分析需求|评估价值|价值分析|优先级|是否值得|值不值得|只分析|仅分析/.test(recognition)
   const complete=/需求识别|识别需求|完整识别|识别客户需求/.test(recognition)
   recognitionScope=/(?:仅|只)(?:做)?(?:需求)?分析/.test(recognition)&&!/(?:再|并)拆解/.test(recognition)?'仅分析':complete||wantsSplit===wantsAnalysis?'完整识别':wantsSplit?'仅拆解':'仅分析'
  }
  if(stage==='01'&&recognitionScope!=='完整识别')refs.delete(folder+'Templates/需求识别模板.md')
  if(!stage||stage==='02'||(stage==='01'&&recognitionScope!=='仅拆解')){
   const direct=matched
   const diagram=stage==='02'&&direct.find(r=>r.name==='业务逻辑设计'&&r.triggers.some(k=>/(图|决策表)$/.test(k)&&focus.includes(k)))
   chosenMethods=diagram?[diagram]:direct.filter(r=>!stage||focus.includes(r.name)||/分析|设计|对标|竞品|比较|梳理|场景|影响/.test(focus)).slice(0,1)
   for(const r of chosenMethods)files.push(r.path)
   for(const r of direct)if(!chosenMethods.includes(r))refs.add(r.path)
  }
  if(!active&&!chosenMethods.length&&!copyOnly&&!sampleTask)refs.add(folder+'流程索引.md')
  if(stage!=='01'){
   if(/页面|原型|交互|筛选|弹窗|界面/.test(focus))for(const n of ['交互完整性','异常与边界场景'])refs.add(folder+'Checklists/质量检查.md#'+n+'检查')
   if(/原型/.test(focus)&&stage==='04')refs.add(folder+'Checklists/质量检查.md#原型验收检查')
   if(/批量|删除|审批|权限/.test(focus))refs.add(folder+'Methods/业务逻辑设计.md')
  }
 }
 if(active?.id!=='01'){
  if(/数据(?!库|架构|模型|结构)|筛选|指标|图表/.test(focus)&&!sampleTask)shared('数据展示')
  if(/文案|提示语|错误提示/.test(focus))shared('文案')
 }
 if(copyOnly&&!active)files.push('02-Shared/文案规范.md')
 if((developer&&/原型/.test(focus))||sampleTask)refs.add('02-Shared/样例数据准备规范.md')
 refs.add('03-Skills/角色与任务技能映射.md')
 let exploration=null
 if(active?.id==='01'){
  const noWeb=/禁止上网|不(?:要|用|许|可|得|允许|必)?(?:上网|联网|对外检索|查网)|禁止联网|仅用现有资料|只用现有资料|仅依据所给材料|只依据所给材料/.test(task)
  const noInterview=/不许提问|别提问|不提问|不要访谈|无需访谈|禁止提问|不允许提问|禁止联系|不要联系|不许联系|不要提问|别问|不要问|不必询问|无需询问|不要询问|不联系|不用问/.test(task)
  const channels=['已有资料']
  if(!noWeb)channels.push('自主检索')
  if(!noInterview)channels.push('提交者访谈')
  exploration={mode:'主动探索',channels,interviewSkill:noInterview?null:'grilling',manualEntry:noInterview?null:'/grill-me',scope:'遵循用户限制，仅在存在材料缺口时询问，不自动联系第三方'}
  for(const m of methods.filter(m=>['竞品分析','用户与业务场景分析'].includes(m.name))){
   if(!files.includes(m.path))refs.add(m.path)
  }
 }
 const aiNative=role===pm&&requested
 if(aiNative)files.push(folder+'Standards/AI产品设计规范.md')
 const product=match(cwd)
 const visual=hasUI&&!(developer&&delivery)&&active?.id!=='01'&&!detailDesign&&!/(?:原型工程|框架|路由)(?:规范|规则|审计|维护)/.test(focus)
 const uiDesign=visual?{skills:['bbfe-qax-dsh','ui-ux-pro-max'],productSpec:product?path.join(products,product.name,'Common/设计规范/UI设计规范.md'):null,scope:'先核对本产品现行设计及同类页面，按技能适用范围执行，勿以路由代替校验'}:null
 if(visual){
  shared('UI设计')
  if(!developer)refs.add(folder+'Checklists/质量检查.md#UI设计检查')
 }
 const interaction=visual&&(behavior||/原型|页面|界面|筛选|弹窗|抽屉|表单/.test(focus))
 const interactionSpec=interaction&&product?path.join(products,product.name,'Common/设计规范/交互设计规范.md'):null
 if(interaction){
  shared('交互设计')
  if(!developer)refs.add(folder+'Checklists/质量检查.md#交互完整性检查')
 }
 const paths=files.map(p=>path.join(base,p))
 if(product)paths.push(product.entry)
 if(uiDesign?.productSpec)paths.push(uiDesign.productSpec)
 if(interactionSpec)paths.push(interactionSpec)
 const optional=[...new Set([...refs].map(p=>path.join(base,p.split('#')[0])))].filter(p=>!paths.includes(p))
 const checkSections=[...refs].filter(p=>p.includes('#')).map(p=>p.split('#')[1])
 const deliveryOnly=developer&&delivery&&/只(?:看|查|检查|核对|讨论|读)|仅(?:检查|核对|讨论)|(?:git\s*(?:status|状态))/i.test(focus)
 const inspect=deliveryOnly||readOnly||discussion||(developer&&(engineeringAnalysis||codeReview))||active?.id==='04'||(active?.id==='03'&&/验收|验证|复验/.test(focus))||/评审|审查|诊断|为什么|分析原因|code review/i.test(focus)
 const designOnlyTask=developer&&technicalDesign&&!/编码|写代码|开发实现/.test(focus)
 const deliveryPlan=developer&&delivery&&deliveryDocs.test(focus)
 const mode=inspect?'只读分析或评审，不自动修改':deliveryPlan?'仅准备交付材料，不自动提交、推送或部署':designOnlyTask?(detailDesign?'正式开发阶段续写详细设计，不自动编码':'技术方案设计，不自动编码'):'按本阶段用户授权范围执行'
 const designGate=role===pm&&(['01','02'].includes(active?.id)||nextFlows.includes('02')||(!active&&chosenMethods.some(m=>/设计|方案探索/.test(m.name))))?routes[0].path+'#进入功能设计前的确认':null
 return {role,interactionSpec,uiDesign,aiNative,stages,mode,recognitionScope,exploration,designGate,flows:active?[active.id]:[],nextFlows,methods:chosenMethods.map(m=>m.name),files:paths,optional,checkSections,product,missing:paths.filter(p=>!fs.existsSync(p))}
}
module.exports={route,match,routes,methods,registry,base,products}
if(require.main===module){
 const args=process.argv.slice(2)
 function get(k,def){const i=args.indexOf(k);return i<0?def:args[i+1]}
 const role=get('--role')
 if(role&&!['产品经理','开发者'].includes(role))throw Error('只支持产品经理或开发者')
 console.log(JSON.stringify(route(get('--cwd',process.cwd()),get('--task',''),role,get('--ai-native')),null,2))
}
