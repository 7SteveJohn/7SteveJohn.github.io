---
id: filebutler-v2-rust-refactor
title: FileButler v2.0.0 重构复盘：从 Python 单体到 Tauri v2 + Rust 与四库隔离
date: 2026-12-29
readTime: 9 分钟
category: 架构设计
summary: 记 FileButler 从 1.x Python 单体改写到 v2.0.0（Tauri v2 + Rust 原生核心、四库隔离与按需启动 Sidecar）的过程：为什么改、哪些留在 Python、怎么拆库防锁，以及旧版单库如何只读无损迁移。
cover: assets/images/covers/cover-filebutler-v2.svg
tags: [Rust, Tauri, SQLite, USearch, 架构设计, FileButler]
---

写完上一篇 [FileButler 1.x 原理手记](/p/filebutler-local-rag.html) 之后又迭代了一段时间，随着监控目录变大、正文库和知识库越积越多，原本「Python 单体 + 单文件 `filebutler.db`」的底子开始有点吃力。

后台跑正文切块或者向量入库的时候，前台点一下收藏、加个标签、写条批量移动日志，都要去等同一把 SQLite 写锁，偶尔会卡一下。另一个别扭的地方是内存占用：有时候我只想搜个文件名或者翻一下目录树，后台照样挂着整套 Python 环境、文档解析依赖和模型适配代码。文件数量一多，靠 SQL 现算目录递归体积和逐行构建路径字符串也慢了下来，向量那一块同样缺统一的量化和去偏边界。

2.0 把底层重新搭了一遍，但以前定下来的几件事没动：找文件要快，批量整理先出清单确认、按批次能撤销，关掉或者没装大模型时基础功能照常能用。

## 哪些迁进 Rust，哪些留在 Python

刚开始也动过全用 Rust 重写的念头，真列清单盘了一遍就打消了。PDF、Office 文档解析、OCR 和各家模型接口在 Python 里最省心，格式兼容性也经过验证，为了「全栈单一语言」从头再写一套，既费时间，效果也未必赶得上现有的库。真正影响日常手感的，其实是窗口壳层、文件编目、内存检索、自然语言筛选、文件操作和后台调度这些高频路径。

最后对照 `rpc-protocol-v2.json` 里的 230 个接口，按冷热路径切成了四块：`rust: 119`、`sidecar: 101`、`host_internal: 7`、`hybrid: 3`。

```text
src-tauri/
  app/                 Tauri v2 桌面壳、托盘、全局热键与命令路由
  crates/
    fb-storage/        四库隔离存储与单写者连接池
    fb-catalog/        文件编目、监控与 SoA 紧凑内存索引
    fb-nlquery/        零模型自然语言解析与拼音匹配
    fb-vector/         USearch 自适应向量索引与 Hubness 去偏
    fb-fsops/          文件批量操作、整理撤销与去重
    fb-scheduler/      低打扰后台任务调度器
    fb-sidecar/        Named Pipe Sidecar 进程治理与熔断
    fb-usn-svc/        可选只读 NTFS MFT/USN 索引服务
worker/                按需启动的瘦身 AI 与文档解析子进程 (fb-ai-worker)
contracts/             schema-v2.sql / rpc-protocol-v2.json / nlquery-fixtures.json
```

这样切完之后，搜文件、解析条件胶囊、看目录树、预览、整理与撤销、重复文件清理全都标成 `starts_sidecar: false`。只要不去跑知识库问答、文档解析、向量化或者图片描述，Python 子进程 `fb-ai-worker` 不会被拉起来。

`FileButlerUsnSvc`（`fb-usn-svc`）这次也放进了安装包里，包含只读的 NTFS MFT/USN 服务、检查点表 `usn_checkpoints` 和状态探活接口。不过 2.0.0 的主扫描暂时还是走原来的 Win32 并行遍历，等只读权限边界和检查点机制跑稳了，再慢慢切过去。

## 拆成四个库，把写权限分开

单一 SQLite 文件锁表的时候，单靠把 `busy_timeout` 调大其实治标不治本，读写双方还是挤在一个文件里。2.0 干脆按写入方拆成四个库（另外上游记忆模块自己单独管着 `shihai/memory.db`），约定每个库只允许一个进程写，另一侧只开只读 WAL 连接。

| 数据库 | 唯一写者 | 另一侧权限 | 主要内容 |
|---|---|---|---|
| `user.db` | Rust 主进程 | Sidecar 只读 WAL | `settings`、`rules`、`favorites`、`operations`（事务日志）、`sync_outbox`（路径变更发件箱） |
| `catalog.db` | Rust 主进程 | Sidecar 只读 WAL | `watch_roots`、`file_index`、`usn_checkpoints`、独立 `file_fts`（`trigram`） |
| `content.db` | Python Sidecar | Rust 只读 WAL | `doc_content_state`、`doc_content_fts`（`trigram`）、`sync_cursor` |
| `knowledge.db` | Python Sidecar | Rust 只读 WAL | `vector_spaces`、`kb_files`、`chunks` + `chunk_fts`、`kb_facts` + `kb_facts_fts`、`img_index`、`img_clip`、`sync_cursor` |

连接池写在 `fb-storage/src/pool.rs` 里：每个可写库配一条专职写线程 Actor 串行处理写入，再配四条只读 WAL 连接并行查询。所有只读连接都以 `SQLITE_OPEN_READ_ONLY` 打开，并带上固定参数：

```sql
PRAGMA query_only = ON;
PRAGMA busy_timeout = 15000;
PRAGMA mmap_size = 268435456; -- 256 MB
PRAGMA cache_size = -4000;    -- 约 4 MB / 连接
```

哪边不小心调错接口尝试往只读库写数据，SQLite 会直接拒掉并返回 `StorageError::ReadOnly`。另外做安全 `VACUUM` 时，连接池也能先暂停只读连接的 `mmap`，收缩完再恢复，避免文件大小变化和内存映射冲突。

拆完库以后，马上要面对的问题是文件移动、删除怎么同步给 Sidecar。做法也比较直接：Rust 改完文件只往自己可写的 `user.db.sync_outbox` 追加记录（`path_moved`、`path_removed`、`dir_removed`）。Sidecar 消费完以后，不回头改 `user.db`，而是把游标 `last_outbox_id` 写在各自可写的 `content.db` 和 `knowledge.db` 的 `sync_cursor` 表里。两个进程在写入权限上没有一点交叉。

建表时还顺带修了两个容易出事的地方。一是 `catalog.db` 的 `file_fts` 和 `knowledge.db` 的 `chunk_fts`、`kb_facts_fts` 都改用独立 FTS5 表，配显式的 `AFTER INSERT / DELETE / UPDATE` 触发器（如 `fi_ai`、`fi_ad`、`fi_au`），避开以前外部内容表在 `rebuild` 时损坏的问题。二是 `knowledge.db` 加了 `vector_spaces` 元表，按 `provider:model:dim`（比如 `ollama:qwen3-embedding:0.6b:1024`）把索引文件和维度隔开，避免用户换了向量模型后新旧向量混在一起查。

## 内存索引、规则解析与搜图去偏

### 列式内存索引与快照

以前在内存里给每个文件留一个对象、每个对象挂一条完整路径字符串，数量一上去内存涨得快，缓存局部性也差。`fb-catalog/src/memindex.rs` 换成了结构体数组（SoA）加连续字节池。

目录信息放进 `dir_pool` 里做前缀去重，每个目录及其祖先只存一份；文件增删改时顺着父链按 `O(depth)` 更新 `recursive_files` 和 `recursive_size`，这样查任意目录的文件数、总体积，或者懒加载 `dir_tree_children` 都能压在 1ms 以内。原始 UTF-8 文件名连续存在 `name_arena` 里，汉字拼音按 `"{full}\0{initials}"` 存在 `pinyin_arena` 里，纯 ASCII 文件名直接跳过拼音分配（`span = 0`）。路径查表用的 `slot_table: Vec<u32>` 直接对 `(dir_id, name_ci)` 做 FNV-1a 64-bit 哈希开放定址，省掉了大量 `String` 键的堆分配。

启动加载时读写 `catalog_mem.bin` 快照：文件头固定 28 字节（`magic(8) + format_version(4) + data_version(8) + payload_len(8)`），尾部带 4 字节 `crc32fast` 校验和，落盘走 `MoveFileExW`（`MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH`）原子替换。校验对不上就直接报错回退重算，免得带着坏索引继续跑。

### 零模型筛选与共享夹具

像「上周那个大于 100M 的 PDF 报告」这类查询，其实用不着惊动大模型。`fb-nlquery` 在本地不到 1ms 就能把时间范围、体积、扩展名、类别和目录提示拆出来，生成几枚能点 `×` 去掉的 `QueryChip` 条件胶囊（对应 `disabled_chips`）。

迁移解析器的时候最怕改着改着和旧版 Python 语义差一点。仓库里专门抽了一份 20 条用例的 `contracts/nlquery-fixtures.json`，Rust 单元测试直接读它，逐字段核对 `raw`、`text`、`chips`、扩展名、大小阈值、目录后缀，以及校正本机时区之后的时间相对偏移与绝对戳。

### USearch 切换阈值与搜图去偏

向量检索放在 `fb-vector` 里，底层用 USearch SIMD 引擎，默认按 `f16` 量化落盘，内存和磁盘大概省一半。索引规模低于 `20,000` 条时直接跑 `exact_search` 全量 SIMD 精确扫描，个人资料库一般都在这个量级以内，能保住 100% 召回；达到或超过 `20,000` 条再切到 HNSW 近似近邻（`connectivity=16`, `expansion_add=128`, `expansion_search=64`）。

做 Chinese-CLIP 跨模态搜图时还遇到一个典型毛病，就是高维空间里的 Hubness 现象：某些构图泛化的壁纸或者风景图，跟好多无关查询词算余弦相似度都挺高，老排在前面。`fb-vector/src/hubness.rs` 用的办法挺朴素，没额外挂分类模型：拿 8 条中文泛化描述（「一张照片」「一张图片」「壁纸」「风景」「电脑截图」「插画」「日常照片」「东西」）求均值并 L2 归一化成一个背景锚点向量，检索时把和背景锚点太像的分数扣掉一部分。

```text
raw_score = dot(v_norm, q_norm)
hub_score = dot(v_norm, anchor_norm)
adj_score = raw_score - 0.65 * hub_score

保留条件：
  1. raw_score >= 0.405 且 adj_score >= 0.165
  2. adj_score >= top_adj - 0.048   (相对 Top-1 落差过滤)
```

加完这几道门槛，排在尾巴上的无关壁纸基本就能过滤干净。

## 管住独立运行的 Python 子进程

把 Python 拆出去当独立进程，紧跟着就是三件琐事：怎么安全通信、不用的时候怎么省内存、主程序万一崩溃怎么不留孤儿进程。

`fb-sidecar` 走的是 Windows Named Pipe（`\\.\pipe\filebutler-worker-{pid}-{nonce}`）配合 NDJSON UTF-8 帧协议，一条连接全双工读写分离。请求用自增 `id` 映射到 `oneshot::Sender` 支持并发，worker 主动推送的 `$/event` 通过 `tokio::sync::broadcast` 转发给前端。

鉴权没把密钥塞在命令行参数或环境变量里（怕被进程列表看到），每次启动生成 256-bit 随机 `SessionToken`，只走 stdin 首行发给子进程，发完立刻关掉 stdin；结构体 `Drop` 时用 `write_volatile` 把字节覆写清零，连上管道后再做一次 `$/handshake`。

进程生命周期这边，管理器初始化时不拉起子进程，第一次调到冷路径接口才启动；平时盯着最后活跃时间和在途请求数，连续空闲 900 秒（15 分钟）且没有任务在跑，就发 `$/shutdown("idle_recycle")` 让它自己退出，下次要用再拉起来。启动时加了 `CREATE_NO_WINDOW` 避免弹黑框，同时立刻把进程绑到匿名 Win32 Job Object 并打开 `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`。哪怕主进程意外闪退，Windows 内核也会把整个后代进程树一起收掉（包括 Python 启动器拉起来的真实解释器）。遇到非预期断连，所有在途请求会立刻报错返回，5 分钟滑动窗口里重启超过 3 次就触发熔断，避免反复重启。

## 1.x 单库到 2.0 四库的只读迁移

老用户升级最怕丢配置、丢数据，或者迁一半坏了回不去。`worker/storage/migrate_v1.py` 从头到尾只用 `file:<v1_path>?mode=ro` 只读 URI 配合 `PRAGMA query_only=ON` 打开原来的 `filebutler.db`，不改旧库一个字节。

开始迁移前先查磁盘剩余空间，至少要有 `max(1.5 * v1_size, 3 GB)` 才开工。之后分 5 步走：`step1_user`（`user.db`）、`step2_knowledge`（`knowledge.db`）、`step3_content`（`content.db`）、`step4_catalog`（`catalog.db`，`file_index` 按 50,000 行一批流式导入）、`step5_finalize`（四库完整性核验）。每一步先往 `.migrating` 临时文件里写，验完再原子替换过去。

进度记在 `migration_state.json` 里，中途关掉软件，下次打开可以从上一步接着来；如果中途取消或失败，就把没写完的 `.migrating` 文件清掉。四库全部核验通过以后才写入 `v2_ready.json`，标记升级完成。

## 留下的几条边界

跨语言改写期间，把 `schema-v2.sql`、`rpc-protocol-v2.json` 和 `nlquery-fixtures.json` 固定下来，再用 `tests/test_v200_contracts.py` 自动跑一遍校验，省去了不少前后端和双进程之间反复对字段的麻烦。

文件操作这边，`fb-fsops` 遇到重名依然只往后补 `(1)`、`(2)`，不做静默覆盖；跨盘移动自动退回 `copy + remove`。撤销也不含糊，`undo_batch` 会明确跳过本来就不可逆的 `copy` 和进了系统回收站的 `trash`，不硬着头皮假装什么都能回滚。

这次底座换完，平时用起来最直接的感觉是日常搜索不再跟着后台任务卡锁，也不用一直挂着重进程。至于先预览清单再动手、没有模型照样能用这些老规矩，还是照旧。
