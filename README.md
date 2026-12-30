# Agent-System 2.6.0

日常使用从 [AGENTS.md](AGENTS.md) 进入。维护时先查[设计进度](设计进度.md)。同一规则只定义一次，跨角色行为归 00-Common，跨角色资源归 02-Shared，角色和产品只补差异。

- **01-Roles**　入口负责选路。原则说明职责，Workflows 管阶段，Methods 管专项方法，Standards 给判断依据，Checklists 只列检查问题，Templates 只给输出结构。交互方法直接指向共享规范。无内容不建占位文档。
- **03-Skills / 04-Knowledge**　按任务选技能或经验。候选经验须确认后才转规则。
- **同级 Agent-Projects**　registry.json 登记实际工作树。项目入口引用 Common 事实、Product 规则和 Development 工程约束。登记新产品时建立 Common/设计规范/ 下独立的 UI设计规范.md 和交互设计规范.md。私有资料不打入通用包。

## 本地检查

```powershell
node Scripts/check.cjs
node Scripts/check.cjs --local
node Scripts/route.cjs --cwd "目标项目路径" --task "先分析需求，再做功能设计"
```

通用包执行第一条，本机再执行第二条核验登记目录。调整规则后校验正反例、跨阶段切换、链接与锚点。已确认后同步相关入口。

路由只建议读取范围，不执行联网、派工、批准或写入。files 是本步入口，optional 为按需引用，checkSections 指定检查章节。flows 和 methods 表示当前流程与方法，nextFlows 只提示后续阶段。designGate 提示核对需求确认。recognitionScope 表明需求识别范围，exploration 提示取材渠道。用 --ai-native on 或 off 复现本任务开关。uiDesign 和 interactionSpec 指向界面任务所需技能及产品资料。