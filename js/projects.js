/**
 * 个人项目数据配置 (projects.js)
 * ----------------------------------------------------
 * 💡 如何添加你的新项目？
 * 复制下方任意一个对象结构，粘贴到数组最前面即可！
 * 
 * 字段说明：
 * - id: 唯一标识（数字或英文简写）
 * - title: 项目名称
 * - category: 分类标识 (all | desktop | android)
 * - categoryName: 分类显示名称（如：桌面应用、Android 应用）
 * - description: 一句话/简短介绍。❗卡片与弹窗都读这一份（改完跑 node scripts/gen-card-copy.js 同步进 index.html）
 * - tags: 技术栈标签数组（如：["Vue 3", "Vite", "Tailwind"]）
 * - image: 项目封面图（可选。不填时自动渲染「渐变+首字母」品牌封面；可填网络链接或 assets/images/ 本地路径）
 * - demoUrl: 在线演示地址（若暂无请填 "#"）
 * - githubUrl: 源码仓库地址（GitHub/Gitee链接，若暂无请填 "#"）
 * - downloadUrl: 下载地址（如蓝奏云网盘链接，若暂无则不填该字段）
 * - downloadPwd: 下载提取码/密码（与 downloadUrl 配套，若无密码则不填）
 * - featured: 是否推荐在醒目位置展示 (true / false)
 * - archived: 历史项目（true 时不上主展示，只出现在产品区底部的「历史项目」里）
 * - role: 我在项目里担任的角色（只写当了什么，别强调独立/一个人）
 * - challenge: 技术难点与解法（写清「难在哪 + 怎么解的」，别写成功能介绍）
 * - details: 点击查看详情时的完整介绍（已拆到 js/project-details.js 的 window.PROJECT_DETAILS[id]，按需懒加载；
 *            本文件只保留卡片/弹窗首屏需要的元数据，减小首屏体积）
 */

window.PROJECTS_DATA = [
  {
    id: "filebutler",
    title: "FileButler · 本地文件管家",
    category: "desktop",
    categoryName: "桌面应用",
    description: "底层升级 Tauri v2 + Rust 原生引擎与四库隔离存储。支持零模型大白话解析与条件胶囊筛选、可选本地搜图（首次需下载约 182 MB 模型）与知识库研读；整理先出方案由你勾选，执行后整批可撤销。从 1.x 可无损自动升级。",
    tags: ["Tauri v2 / Rust", "四库隔离存储", "大白话/条件胶囊", "本地知识库研读", "方案预览/一键撤销"],
    image: "assets/images/cover-filebutler.webp?v=20261219",
    demoUrl: "https://github.com/7SteveJohn/FileButler/releases",
    githubUrl: "https://github.com/7SteveJohn/FileButler",
    downloadUrl: "https://wwblz.lanzouu.com/iaoHh4k8oj6h",
    downloadPwd: "7qnk",
    featured: true,
    role: "开发",
    challenge: "既要搜得快、内存省，又不能在写库和批量移动文件时出差错。2.0 把文件编目、常驻内存索引、USearch 向量检索与调度迁到 Rust 原生引擎，存储拆成 user / catalog / content / knowledge 四库隔离消除写锁竞争，AI 与文档解析拆为按需懒启动、空闲 15 分钟自动回收的子进程；批量整理前必须弹出清单确认，底层记事务日志，随时按批次撤销。",
    // ↓ 版本/运行环境/校验码：填上即显示在弹窗里，留空自动隐藏
    version: "v2.0.0",
    updated: "2026-12-19",
    // 更新公告：桌面贴在卡片右上侧（窄屏收成一行）；items 建议 3–4 条，summary 用于窄屏
    announcement: {
      version: "v2.0.0",
      date: "2026-12-19",
      items: [
        "底层迁移 Tauri v2 + Rust 原生核心引擎",
        "四库隔离存储与 1.x 旧库后台无损自动升级",
        "零模型大白话解析与可点按删减的条件胶囊",
        "三套重构主题与去术语化 5 分区设置"
      ],
      summary: "Tauri v2 + Rust 重构 / 四库隔离 / 条件胶囊搜索"
    },
    // 更新记录：来自 GitHub Releases（7SteveJohn/FileButler），最新在前
    changelog: [
      { v: "v2.0.0", date: "2026-12-19", items: [
        "全新原生架构：桌面壳层、文件编目、常驻内存索引、自然语言解析、向量检索（USearch）、文件操作与任务调度迁移至 Tauri v2 + Rust 原生模块；AI 与文档解析改为按需懒启动、空闲 15 分钟自动回收的独立瘦身子进程",
        "四库隔离存储与无损自动升级：拆分为 user.db / catalog.db / content.db / knowledge.db 四库独立管理（Single-Writer 边界），消除写锁竞争并降低磁盘占用；首次启动自动检测 1.x 旧库并在后台流式无损迁移，保留原有配置与模型",
        "大白话自然语言解析与条件胶囊：零模型本地毫秒级解析时间、大小、格式、类别与部分口语词，搜索框下方实时展示可点按 × 删减的条件胶囊；输入时并发触发文件名检索与异步搜图（正文搜索独立触发）",
        "本地多模态与可选只读服务：支持 Ollama 自动探测与拉起、LM Studio 及 OpenAI 兼容云端 API 混搭接入；集成 Chinese-CLIP ONNX 搜图管线（模型权重约 182 MB，首次使用需下载）；已随包内置 FileButlerUsnSvc 只读服务及状态探活（主扫描当前仍走 Win32 并行遍历）；API 密钥经 Windows DPAPI 本机加密",
        "界面全面焕新：概览页重构为桌面级 Bento 布局与多段彩色存储条；三套重构主题（晨纸白 / 云雾灰 / 曜石黑）；去术语化 5 分区设置与任务中心抽屉；4 场景文件整理流程；全局中英文文案精简与 Windows 原生字体混排（Segoe UI Variable Text + Microsoft YaHei UI）"
      ]},
      { v: "v1.5.5", date: "2026-12-06", items: [
        "CPU / GPU / 内存三线低打扰索引：新增「低占用 / 均衡 / 极速」三档性能策略（默认小批量 + 错峰休眠脉冲），支持 bge-m3 限核纯 CPU 模式、仅电脑空闲时运行后台索引及图片补描述「停止描述」；图片入模前自动等比缩放至长边 ≤ 1024px（不改原图），索引模型短驻留用完即卸，超大文档分段向量化（每段 ≤ 64 块）",
        "防爆 C 盘与存储瘦身：首次启动探测空闲非系统盘默认推荐迁移（如 D:\\FileButlerData）；数据盘低于 10 GB 预警、低于 3 GB 自动熔断暂停后台索引与备份；向量落盘升级为 float16 半精度（100% 兼容历史 float32 库，内存保持 float32 检索）并提供一键压缩；备份升级为 .db.gz 压缩归档（恢复兼容 .db / .db.gz），缩略图缓存上限可配 512 MB + LRU 淘汰",
        "全链路智能引导与交互打磨：升级首次启动向导按硬件与盘符自动推荐目录与档位；设置页新增「显示高级设置」统一折叠开关；文件页搜索无结果提供场景化引导入口（搜正文 / 问知识库 / 清空筛选）；目录树按自然序排列（C: → D: → E:）；修复扫描包含 Windows 保留设备名（如 nul）目录时的路径挂载异常",
        "自动更新链路收口：修复应用内静默升级完成后未自动重启拉起新版窗口的问题；新增更新下载源模式（自动兜底 / 优先国内加速 / 仅直连），全程强制 SHA-256 校验"
      ]},
      { v: "v1.5.0", date: "2026-12-03", items: [
        "知识库研读工作台升级：支持专题笔记本管理、Markdown 双向链接与反向引用跳转、文档大纲导航、文本切片检视、「导读 / 横向对比 / 提炼要点」一键研读，以及直接粘贴截图或拖入文件发起问答",
        "新增知识脉络图谱与核心结论沉淀：自动串联关联文档、主题与结论，画布自由建联与一键整理布局，点节点直读原文或围绕提问；支持从文档提炼核心结论并核验原文依据、原位编辑、置顶归档及带二次确认的彻底删除（绝不触碰硬盘原文件）",
        "新增个人偏好记忆与统一布局交互：本地记住回答风格与整理习惯并在问答自动生效，支持问答框输入「记住：……」快速写入；统一文件页与整理页左侧目录/三组导航布局，优化全站弹窗抽屉交互与中英双语文案",
        "安全加固与解析升级：Windows 下 DPAPI 加密保存云端 API Key，内置预览服务增加随机 URL Token 与沙盒响应头，音视频分段加载上限提至 4 GB；升级 Word / 扫描件 PDF / Excel 解析，支持问答中途一键停止、文件变更同步更新知识库关联与页面异常恢复边界"
      ]},
      { v: "v1.4.5", date: "2026-11-18", items: [
        "内置音频播放与压缩包免解压预览：支持 mp3/wav/flac/ogg/m4a/aac 窗口内播放与 HTTP 206 Range 秒拖，支持 zip/tar/gz/tgz/bz2/xz 零落盘查看内部目录与体积，补齐 TIFF 预览",
        "新增「待清理区」空间管理面板：展示去重与相似图各批次文件数与磁盘占用，支持按批或一键送入系统回收站释放空间",
        "模板化批量重命名与整理前微调：支持 {date}（优先取 EXIF 拍摄日期）、{parent}、{name}、{seq:03} 占位符及冲突预检；整理扫描表支持逐行下拉微调分类",
        "问答引用高亮与窗口内翻页：引用卡片显示精确页码或 Excel 工作表名并高亮实际引用项，点击直接在窗口内打开并翻到对应 PDF 页；原生 Win32 全局热键与 11 段 dHash 相似图零漏检分桶"
      ]},
      { v: "v1.4.4", date: "2026-11-17", items: [
        "重复文件 / 相似图片组内对比：并排看缩略图，自己点选保留哪一份，其余移入待清理",
        "内容搜索命中直接定位：PDF 落在命中页，纯文本与代码高亮命中词",
        "知识库问答可限定范围：按库文件夹或单个文件检索，向量 / 关键词 / 无模型降级三路都遵守",
        "Ollama 不再是默认前提：云端配置可一键切换；修复 HEIC、旧版 .doc、全局热键开关与配置导入导出"
      ]},
      { v: "v1.4.3", date: "2026-11-03", items: [
        "新增扫描件 OCR：扫描版 PDF 由视觉模型 Xiaomi-OCR-0 解析，表格保行列、公式转 LaTeX、按阅读顺序输出",
        "新装用户预置系统目录排除规则（C:\\Windows、Program Files 等），设置页可增删",
        "Ollama 未安装时提供 winget 一键引导；设置页长段说明收进 ⓘ 提示"
      ]},
      { v: "v1.4.2", date: "2026-10-27", items: [
        "设置页新增「模型目录」：模型可放任意盘，改完重启生效",
        "应用内下载的模型也落在同一目录，不再分裂两处",
        "服务在跑却显示 0 个模型时，可一键切到本机模型目录"
      ]},
      { v: "v1.4.1", date: "2026-10-22", items: [
        "修复文件页搜索框点「×」后，除搜索栏外整片界面消失"
      ]},
      { v: "v1.4.0", date: "2026-10-21", items: [
        "中英双语界面，设置里切换即时生效（700+ 词条）",
        "首屏与大库性能：统计改后台、补排序索引、WAL 自动回收",
        "Ollama 自动启动，退出时连推理子进程一起回收",
        "目录树修盘根误判、限 60 项、加搜索；托盘常驻"
      ]},
      { v: "v1.3.1", date: "2026-10-21", items: [
        "应用内更新：下载进度、SHA-256 校验、重启并安装",
        "支持回退上一版；崩溃日志写到数据目录 logs/app.log",
        "知识库：未索引文件可见、显示剩余时间、可中途取消"
      ]},
      { v: "v1.3.0", date: "2026-10-21", items: [
        "向量 + 关键词混合检索（RRF），可选本地 rerank 精排",
        "追问自动改写；来源带标题与页码；上下文 600→1200 字符",
        "PDF 换 PyMuPDF；标题感知切块；支持 .eml 邮件",
        "拼音 / 首字母搜索、EXIF 拍摄时间、相关度排序"
      ]},
      { v: "v1.2.1", date: "2026-09-30", items: [
        "密钥框常驻打码、可查看明文，留空保存沿用已存密钥",
        "「拉取模型列表」复用已存密钥；新增 --disable-gpu 应急参数"
      ]},
      { v: "v1.2.0", date: "2026-09-30", items: [
        "稳定性加固：连接回收、写锁 15s、FTS 分批、数据目录原子迁移",
        "LM Studio 免密钥接入；Ollama 模型常驻 30 分钟"
      ]},
      { v: "v1.1.6", date: "2026-09-20", items: [
        "「检查更新」默认走 GitHub Releases，不用再配更新源",
        "版本号按数字段比较；没有 exe 资产时回落到发布页",
        "只在点击时请求一次，无后台轮询"
      ]},
      { v: "v1.1.5", date: "2026-09-20", items: [
        "全盘正文索引（不依赖模型）、时间线视图",
        "安装向导可选数据位置；网格视图批量选择",
        "修去重清理撤销、VACUUM 空转、数据目录静默回落"
      ]},
      { v: "v1.1.4", date: "2026-09-03", items: [
        "基础功能成形：秒搜、知识库问答、图片语义搜索 + OCR",
        "可撤销的文件整理与重复文件清理"
      ]}
    ],
    requires: "Windows 10 / 11 64-bit（免管理员权限安装）",
    sha256: "ce39164a12080692e96baf6742b4504cd0d7b5aba408d0b661b7fcfabcf54ae5",
  },
  {
    id: "netops-handbook",
    title: "脉络 · 离线网络工程与运维手册",
    category: "android",
    categoryName: "Android 应用",
    description: "装进口袋的离线网络工程与 Linux / 云原生运维手册。教材按领域、章节、小节三级组织，全局倒排索引可直接定位到具体小节；命令支持五平台同屏对照，配套 CLI 沙盒可离线敲命令验证；零权限纯离线，机房断网也能查。",
    tags: ["Jetpack Compose", "120万字运维教材", "五平台命令对照", "738条离线CLI沙盒", "Liquid Glass液态玻璃"],
    image: "assets/images/cover-netops.webp?v=20261128b",
    demoUrl: "https://github.com/7SteveJohn/netops-handbook/releases",
    githubUrl: "https://github.com/7SteveJohn/netops-handbook",
    downloadUrl: "https://wwblz.lanzouu.com/b00q1vy4ra",
    downloadPwd: "991e",
    featured: true,
    role: "开发",
    challenge: "难点在于把 120 万字教材、89 个知识模块与 738 条交互命令完整内置于零权限纯离线应用中，同时兼顾毫秒级全文检索与高帧率实时折光渲染。工程上构建了轻量全局倒排索引将章节检索压至 0.3ms 内，并用 Jetpack Compose 配合 AGSL 着色器分级实现液态玻璃凸透镜折射与低功耗模式平滑切换。",
    // ↓ 版本/运行环境/校验码：填上即显示在弹窗里，留空自动隐藏
    version: "v2.1.0",
    updated: "2026-11-18",
    // 更新公告：精炼胶囊指示条，嵌入产品卡左栏（完整版在详情弹窗）
    announcement: {
      version: "v2.1.0",
      date: "2026-11-18",
      items: ["全新接入 120 万字运维教材全书（50 章）", "全站 Jetpack Compose + 液态玻璃三档光学", "扩至 89 模块 / 41 排障案例 / 738 条 CLI 命令", "76 条五平台命令矩阵（新增 Windows 列）"],
      summary: "教材全书接入（50 章）/ 全站原生界面重写"
    },
    // 更新记录：来自 GitHub Releases（7SteveJohn/netops-handbook），最新在前
    changelog: [
      { v: "v2.1.0", date: "2026-11-18", items: [
        "全新接入 120 万字「运维教材全书」（12 大领域 · 50 章 · 1,003 小节），支持章节 H2 快跳、断点续读与 < 0.3ms 全局倒排索引秒搜",
        "全站 Jetpack Compose 重构与 Liquid Glass 液态玻璃三档光学（极致冕牌水晶 1.37x 凸透镜色散水滴 Dock / 标准云母磨砂 / 纯平省电 + 原生贴底模式），配 22 张横竖屏成对壁纸",
        "知识库全面扩容与全量勘误：89 个知识模块、41 个真实排障案例、76 条五平台命令对照（新增 Windows 列）、738 条离线 CLI 命令、53 道 STAR 面试真题与 199 道自测错题闭环",
        "手机与平板横竖屏全场景优化：横竖屏旋转时成对壁纸无感自动切换（告别裁切变形），紧凑横屏自动切换 48dp 渐进模糊顶栏 + 左侧液态水晶导轨 + 双列网格，老版 NetOps 直接覆盖安装无损保留进度"
      ]},
      { v: "v2.0.5", date: "2026-09-30", items: [
        "修复 Android 13+ 系统返回键派发、冷启动连按误退与后台 I/O 线程分流",
        "搜索交互三路自动收拢，新增装机构建水印与 95 条自动化回归门禁"
      ]},
      { v: "v2.0.4", date: "2026-09-29", items: [
        "底栏选中态纯弹簧滑动重构，知识模块扩充至 68 个，53 道面试真题补齐 STAR 拆解"
      ]},
      { v: "v2.0.0", date: "2026-09-15", items: [
        "纯离线零 INTERNET 权限架构上线：多厂商命令对照、排障闭环字典与离线 CLI 沙盒"
      ]}
    ],
    requires: "Android 7.0+（API 24+；Android 13+ 自动开启完整 AGSL 实时凸透镜色散着色器）",
    sha256: "61d68e964943cc15b3afbb0dc3d99ba82213c05710d18e972bff511bba4eb32c",
  },
  {
    id: "gameboost",
    title: "GameBoost · 游戏底层性能调优",
    category: "desktop",
    categoryName: "桌面应用",
    description: "轻量级 Windows 游戏环境针对性调优工具。专注消除对战交火瞬间的 1% Low 帧率尖刺与输入延迟；自动化协同电源计划、GPU 响应、定时器分辨率与网络节流策略，优化配置支持一键备份还原。",
    tags: ["C#", "PowerShell", "Windows", "游戏性能"],
    image: "assets/images/cover-gameboost.webp",
    demoUrl: "https://github.com/7SteveJohn/GameBoost/releases",
    githubUrl: "https://github.com/7SteveJohn/GameBoost",
    downloadUrl: "https://wwblz.lanzouu.com/i1XLQ47ddyhe",
    downloadPwd: "8uz7",
    featured: false,
    archived: true,
    role: "开发",
    challenge: "系统调优最怕动了关键项导致不稳定或改不回来。因此在优化前会完整导出注册表与策略快照，所有项目都能单独开关或一键还原；修复过局部 Mutex 遭遇垃圾回收导致的单实例互斥失效问题，重构为静态生命周期持有。",
    // ↓ 版本/运行环境/校验码：填上即显示在弹窗里，留空自动隐藏
    version: "v1.0.5",
    updated: "2026-09-03",
    requires: "",
    sha256: "",
  },
  {
    id: "gameboost-dlssg",
    title: "GameBoost-DLSSG · DLSS 帧生成",
    category: "desktop",
    categoryName: "桌面应用",
    description: "专为 RTX 20/30 系显卡定制的 DLSS 帧生成接入工具。基于 DLL 代理实现插帧支持；提供全平台游戏库扫描、DX12 快捷启动引导与加载状态实时诊断，改动独立隔离可安全还原。",
    tags: ["C#", "WinForms", "DLSS 帧生成", "游戏库管理", "Inno Setup"],
    image: "assets/images/cover-dlssg.webp",
    downloadUrl: "https://pan.baidu.com/s/1johUjnwCEfmjpwuz66tqyA?pwd=rw94",
    downloadPwd: "rw94",
    featured: false,
    archived: true,
    role: "开发",
    challenge: "注入 DLL 后，最难的是判断它到底有没有被游戏真正调用执行。这里通过分析游戏运行日志与进程实际载入的模块清单做双重核验；如果首选入口没被唤起，会自动切换备用入口确保代理接管。",
    version: "v1.0.0",
    updated: "2026-09-20",
    requires: "Windows 10/11 · NVIDIA RTX 20/30 系（40 系以上原生支持，无需本工具）",
  },
  {
    id: "paian",
    title: "拍案 · 网文创作工作台",
    category: "desktop",
    categoryName: "桌面应用",
    description: "长篇小说离线写作工作台。码字净产出可换抽卡，抽取灵感卡牌辅助卡文时的破局；体检按敏感词、口头禅与对白节奏分四页签排查；场景卡片可重排，伏笔与因果关系单独牵线追踪。",
    tags: ["Electron", "码字抽卡激励 (N~SSR)", "网文体检雷达", "大纲AI起草", "伏笔追踪与牵线"],
    image: "assets/images/cover-paian.webp",
    demoUrl: "https://github.com/7SteveJohn/PaiAn/releases",
    githubUrl: "https://github.com/7SteveJohn/PaiAn",
    downloadUrl: "https://pan.baidu.com/s/1QRPC49ohJ0fbdrVw8sB--w?pwd=tq52",
    downloadPwd: "tq52",
    featured: false,
    role: "开发",
    challenge: "长篇创作最忌讳两点：AI 擅自污染正文，以及多章节后剧情设定前后撕裂。为此构建了独立的草稿暂存机制，采纳时自动保存快照；场景卡片重排采用无损文本切分，确保拼合还原与原稿逐字节一致；设定检查限定在实体与专有名词的作用域内，避免日常对话修辞引发误报。",
    // ↓ 版本/运行环境/校验码：填上即显示在弹窗里，留空自动隐藏
    version: "v1.0.3",
    updated: "2026-11-07",
    // 更新公告：精炼胶囊指示条，嵌入产品卡左栏（完整版在详情弹窗）
    announcement: {
      version: "v1.0.3",
      date: "2026-11-07",
      items: ["独创码字抽卡激励 (N~SSR)", "体检四页签（敏感词/口头禅）", "文风约束与 AI 味自检", "码字冲刺计时"],
      summary: "码字换抽卡 / 体检分四页签"
    },
    // 更新记录：来自 GitHub Releases（7SteveJohn/PaiAn），最新在前
    changelog: [
      { v: "v1.0.3", date: "2026-11-07", items: [
        "独创码字抽卡激励：码字净产出兑换抽卡，抽取 N~SSR 四级灵感卡牌专治卡文，新卡进手牌、重复卡转墨",
        "体检四页签：敏感词检测、平台惯例（章长·长段·对白比）、口头禅雷达与本章汇总",
        "文风约束与 AI 味自检：草稿/续写默认带六条可执行文风约束，支持按书覆盖；扩充 AI 味自检词表",
        "AI 工坊增加 OOC 检查（对照人物卡判台词）与开头结尾钩子体检",
        "检查更新：设置内可选启动时检查，默认保持关闭坚守纯离线承诺",
        "码字冲刺：支持 15/25/45 分钟沉浸计时，打字历史自动汇总进统计页",
        "数据安全与底层加固：单章高速保存、备份镜像双目录、掉电防损坏与关窗自动快照"
      ]},
      { v: "v1.0.2", date: "2026-09-30", items: [
        "API Key 改为标准密码框交互：支持明文切换与持久化存储",
        "修复 Key 回显接口错误"
      ]},
      { v: "v1.0.1", date: "2026-09-30", items: [
        "书 → 卷 → 章三级结构：导入大纲自动识别卷标与建卷建章",
        "批量写作：卷头支持「写本卷」，每章字数支持弹性配置",
        "设置页支持数据文件夹与备份一键安全迁移",
        "稳定性修复：创建按钮空标题提示、永久删除误报警告修复"
      ]},
      { v: "v1.0.0", date: "2026-09-29", items: [
        "首个开源发布：纯本地长篇网文创作工作台",
        "CodeMirror 6 深度定制编辑器、场景卡片无损重排与伏笔追踪",
        "纯本地离线运行，数据 100% 留存在本机"
      ]}
    ],
    requires: "Windows 10/11（安装版免装 Node.js）",
    sha256: "d8f7f12c5e66e6b1e1dab520b35d80848617105a21ef1976c2ab69b112508e06",
  },
  {
    id: "fluxion",
    title: "Fluxion · 完整版性能套件",
    category: "desktop",
    categoryName: "桌面应用",
    description: "Windows 游戏性能优化工具。协同电源计划、GPU 响应、定时器分辨率与网络节流做底层调优，配合 Standby 内存净化与 EcoQoS 压制；进局自动应用、退局原样还原，优化配置可一键备份。",
    tags: ["C# 原生编译", "50+项底层体检", "治1% Low掉帧", "单机帧生成管理", "内置游戏启动器"],
    image: "assets/images/cover-fluxion.webp?v=20261128b",
    githubUrl: "https://github.com/7SteveJohn/Fluxion",
    demoUrl: "https://github.com/7SteveJohn/Fluxion/releases",
    downloadUrl: "https://wwblz.lanzouu.com/b00q1w00ne",
    downloadPwd: "7062",
    featured: true,
    role: "开发",
    challenge: "主要是 50 余项系统改动的真实状态回读，以及跨架构帧生成目录穿透。每项改动前备份环境快照，状态分四档真实回读，高危硬件项只做只读检测；帧生成端自动穿透二级启动器直达真实渲染目录并留存 .fluxion-orig.bak 原厂备份。",
    version: "v1.3.3",
    updated: "2026-11-18",
    // 更新公告：精炼胶囊指示条，嵌入产品卡左栏（完整版在详情弹窗）
    announcement: {
      version: "v1.3.3",
      date: "2026-11-18",
      items: ["画廊石白 / 黑曜靛蓝双主题与零闪烁换肤", "50+ 项底层体检筛选与 LowLatencyKit 低延迟调优", "Standby 内存净化与 Win11 EcoQoS 能效核压制", "DLSS 0.4.1 / OptiScaler 帧生成与内置游戏启动器"],
      summary: "双主题零闪烁换肤 / 低延迟调优与帧生成"
    },
    // 更新记录：来自 GitHub Releases（7SteveJohn/Fluxion），最新在前
    changelog: [
      { v: "v1.3.3", date: "2026-11-18", items: [
        "浅深双主题视觉重塑：推出「画廊暖石白瓷 / 黑曜星夜靛蓝」双主题三阶材质与 BtnKind 四级按钮体系，新增首页 DashSpotlight 快速开局横幅",
        "全平台统一游戏启动器：自动发现 Steam、WeGame、米哈游 HoYoPlay、库洛鸣潮、Epic 与桌面快捷方式，支持免平台直启 EXE 与 -silent 静默唤起，提取 256×256 图标合成 2:3 暗夜海报",
        "系统底层优化全套模块：集成 Standby List 备用内存净化（MemCleaner）、Win11 EcoQoS 后台能效核压制、LowLatencyKit（DWM MPO / CPU 核心停放 / PCIe MSI / Resizable BAR 状态核验）与并发 DNS 测速"
      ]},
      { v: "v1.3.2", date: "2026-11-18", items: [
        "界面与交互重塑：构建「宣纸石白 / 曜石石墨」浅深双主题三层表面体系，接入 Win11 DWM 原生圆角菜单与 13 类自绘模态弹窗，支持零闪烁即时换肤与跨屏动态 DPI 缩放",
        "体检动态筛选与快捷排障：优化项明细顶部新增实时计数筛选胶囊（全部 / 未生效 / 可调项 / 已生效 / 待确认）与右键快捷调档，支持一键导出未生效项排障摘要",
        "DLSS 运行库巡检与热替换：自动检索游戏目录与二级渲染目录中的 nvngx_dlss.dll / nvngx_dlssg.dll，数字签名白名单核验并支持原厂备份与一键无损升级还原",
        "核心稳定性加固：EmptyWorkingSet 内存修剪自动豁免游戏进程防止进局缺页卡顿；进退局联动单线程串行化；OptiScaler 原生文件无损备份复原与进程内微秒级遥测"
      ]},
      { v: "v1.3.1", date: "2026-11-08", items: [
        "3A 单机与通用游戏全面支持 DLSS MFG 0.4.1 进阶内核，支持 2X~4X 灵活倍率调节",
        "启动器与真实渲染目录自动穿透：精准映射 Cyberpunk 2077（bin\\x64）与巫师 3 渲染核心，彻底解决启动器层误放代理不生效问题",
        "已知游戏专用入口智能联动：2077 等游戏自动绑定 winmm.dll 入口，无视反作弊干扰",
        "全自闭环 Inno Setup 多语言安装包，自动匹配系统语言，零多余弹窗直达向导"
      ]},
      { v: "v1.3.0", date: "2026-11-01", items: [
        "RTX 20/30 系老显卡强开 DLSS 3 帧生成：接管 nvngx_dlssg.dll 代理注入，《赛博朋克 2077》实测 120 ➔ 280 FPS 瞬间翻倍",
        "51 项底层硬核系统体检：18 项可细调，游戏期自适应切档，退出游戏瞬时无感还原",
        "现代 Win11 亚克力视觉重塑：内嵌 MiSans 三字重，边缘消毛刺，深浅色自适应",
        "全自动多级封面游戏库：六大平台全景纳管，Steam CDN / Bing 智能补齐非 Steam 游戏封面"
      ]},
      { v: "v1.2.0", date: "2026-10-15", items: [
        "新增反作弊游戏绕行加载链（d3d12/dxgi），支持《绝区零》《鸣潮》帧生成代理",
        "数据目录自绘异步卡片选择器，支持跨盘符一键无损校验迁移",
        "物理显示器探测与电竞 4:3 / 16:11 快速拉伸切换，附带单屏防黑屏安全保护"
      ]},
      { v: "v1.0.0", date: "2026-09-20", items: [
        "首个发布版本：底层电源计划、NVAPI 驱动级配置与游戏联动原型上线"
      ]}
    ],
    requires: "Windows 10/11 64-bit · NVIDIA RTX 20 系及以上（DLSS 帧生成）",
    sha256: "a62c46052de87fba1a7252f9afbd32b7d1172d1abd0c7d8ddd45bba08c56ca64",
  },
  {
    id: "stacky",
    title: "Stacky 灵叠 · 桌面卡片矩阵与启动台",
    category: "desktop",
    categoryName: "桌面应用",
    description: "Windows 10 / 11 桌面卡片矩阵与启动台。分类直接映射硬盘真实目录，拖进去就是真移动，卸载也不删文件；常用应用按近 7 天使用频率自动置顶，桌面小组件可直接搜索文件。",
    tags: ["PySide6 / Qt", "真实目录映射", "近7天常用推荐", "七类桌面小组件", "原生HID外设电量"],
    image: "assets/images/cover-stacky.webp?v=20261202",
    demoUrl: "https://github.com/7SteveJohn/Stacky/releases",
    githubUrl: "https://github.com/7SteveJohn/Stacky",
    downloadUrl: "https://wwblz.lanzouu.com/b00q1yyolc",
    downloadPwd: "9fvq",
    featured: true,
    role: "开发",
    challenge: "难在卡片要贴在桌面壁纸层，又不能挡住桌面原本的框选和双击。窗口通过 Win32 消息把桌面视图设为所有者，资源管理器重启或前台切换后重新贴回；卡片四周的透明留白用 WM_NCHITTEST 返回穿透，只让内容区响应鼠标。另一侧是目录同步与原生外设电量探测：外部增删改靠文件监听加 80ms 防抖增量回写卡片，外设电量则以纯原生 Win32/HID 接口实现零子进程、零句柄泄漏。",
    version: "v1.0.4",
    updated: "2026-12-01",
    announcement: {
      version: "v1.0.4",
      date: "2026-12-01",
      items: ["近 7 天常用分层推荐与自动避让", "常用应用自动置顶开关", "Everything 搜索全盘计数与 100 项上限", "原生 Win32/HID 外设电量胶囊与桌面卡"],
      summary: "常用分层推荐 / 应用自动置顶 / 外设电量胶囊"
    },
    // 更新记录：来自 GitHub Releases（7SteveJohn/Stacky），最新在前
    changelog: [
      { v: "v1.0.4", date: "2026-12-01", items: [
        "建议卡片升级为「近 7 天常用」分层推荐：跨快捷方式去重、过滤散落文档与卸载/驱动工具，按「前排办公/效率 → 后排影音/消遣/游戏」自然排布，首次出现自动避让已有卡片",
        "常用应用自动置顶：设置页「交互 → 系统行为」新增开关，启动应用后按使用频率自动前移",
        "Everything 桌面搜索微件升级：支持全盘真实匹配总数显示，结果上限提升至 100 项，优化圆角滑块滚动条体验",
        "外设电量显示（原生 Win32/HID 实现）：零外部子进程、零内存与句柄泄漏，提供任务栏半透玻璃电量胶囊与桌面卡片；支持点击勾选、左右拖动微调与一键固定位置，防系统托盘临时图标闪现抽搐，无兼容设备自动彻底隐藏；覆盖标准蓝牙（BAS/HFP）、罗技 2.4G（HID++ 2.0 Lightspeed/Bolt/Unifying）及部分主流国产 2.4G HID（Akko 键盘、ATK/VXE/VGN 鼠标、迈从/C-Media 耳机、猛犸无线麦克风）",
        "视觉交互与升级保护：收敛玻璃高光与边界质感，优化 2×2 天气卡片排版、设置页主题预览与展开抽屉顶部工具栏悬停浮现；绿色便携版覆盖更新保留 config.json 配置"
      ]},
      { v: "v1.0.3", date: "2026-11-18", items: [
        "视觉与设置中心重塑：采用分组卡片布局、侧边导航与搜索过滤，适配 Win11 同色沉浸圆角标题栏；提供「深色磨砂 / 浅色云母 / 纯黑 OLED」三套可视主题预览卡",
        "卡片动效打磨：新增底部胶囊分页指示器、滚轮平滑滑动翻页、多色阶矢量天气图标与 120Hz 亚像素浮点图标悬停缩放",
        "稳定性与多屏加固：移除 WA_NativeWindow 提升逻辑彻底消除卡片与抽屉双层重影；config.json 原子替换落盘与 .bak 断电自愈；多显示器独立边界钳位与物理目录增量无损同步",
        "平滑覆盖安装与开箱便携版：新增 --quit 优雅退出与底层运行时 DLL 占用自动原位避让，便携版内置 portable.flag 完全自包含"
      ]},
      { v: "v1.0.2", date: "2026-11-15", items: [
        "分辨率 / 远程桌面适配：切换分辨率后卡片与小组件不再重叠，整个桌面按「布局画布」等比缩放，位置 / 卡片尺寸 / 图标槽 / 标题 / 微件一起缩放",
        "从别的分辨率切回原生分辨率时从保存布局重新换算，逐像素还原；首次在远程小分辨率启动也能识别布局原本所属画布",
        "临时避让不再写回配置，避免远程小屏坐标覆盖用户原布局；补充监听屏幕几何与 DPI 变化信号"
      ]},
      { v: "v1.0.1", date: "2026-11-13", items: [
        "浅色主题下确认框、输入框等原生弹窗白底白字不可读，改为按系统明暗自动切换整套配色；运行中切换主题实时刷新",
        "浅色主题下时钟、系统监控、正在播放、抽屉等自绘组件的文字 / 图标 / 按钮改为高对比深色；深色承载区内白字不变",
        "深色主题外观保持原有样式；设置页、安装脚本与 README 版本号更新到 1.0.1"
      ]},
      { v: "v1.0.0", date: "2026-11-13", items: [
        "首个公开版本：桌面超椭圆卡片矩阵、物理目录映射、16px 网格吸附与碰撞避让",
        "应用启动台、全局热键唤起、托盘常驻；六类桌面小组件",
        "设置 → 备份导出 / 导入 config.json；配置与图标缓存均保存在本机"
      ]},
    ],
    requires: "Windows 10 / 11 x64（安装版与便携版无需 Python）",
    sha256: "07b9aea595270958f495bbd85605d8c110a28a158cfde9884e8f8895ab614128",
  }
];
