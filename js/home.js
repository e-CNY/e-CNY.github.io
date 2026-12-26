/* js/home.js —— 工具站首页（52 首屏 / 每次 52 加载更多 / 搜索高亮 / 最近使用） */
(function () {
  'use strict';

  var TOOLS = [
    { name: '电子签名生成器', emoji: '✒️', desc: '1.画笔设置 画板底图 画板工具 智能裁切 导出保存图片 矢量图', href: 'tools/e-signature/index.html', category: '图像' },
    { name: '图片调色与滤镜', emoji: '🌅', desc: '2.上传图片 预设滤镜 旋转与翻转 光影色彩调整 特效叠加 导出', href: 'tools/image-filter/index.html', category: '图像' },
    { name: '成语词典查看器', emoji: '📔', desc: '3.前缀 包含 精确 模糊 正则搜索 随机成语接龙 抽卡 词库统计', href: 'tools/idiomDict/index.html', category: '文档' },
    { name: '图片取色与配色', emoji: '🖍️', desc: '4.上传图片 取色模式 导出配色 图片微调 配色占比对比度 预览', href: 'tools/color-extractor/index.html', category: '图像' },
    { name: '照片处理与排版', emoji: '📸', desc: '5.加水印与换底色 智能抠图 裁剪旋转 证照排版打印 压缩转换', href: 'tools/watermark/index.html', category: '图像' },
    { name: '梗图表情包生成', emoji: '😂', desc: '6.上传底图 一键模板 图片处理 梗图文字 文字样式 贴纸与标记', href: 'tools/meme-generator/index.html', category: '图像' },
    { name: '图片切图与拼接', emoji: '🧩', desc: '7.网格切图 长图拼接 网格拼图 导出多格式 画质调整 添加水印', href: 'tools/image-slicer/index.html', category: '图像' },
    { name: '图片处理全家桶', emoji: '🖼️', desc: '8.格式转换与压缩 EXIF查看与清除 图片转ASCII 上传图片设置', href: 'tools/image-toolbox/index.html', category: '图像' },
    { name: '图片编码互转器', emoji: '🖇️', desc: '9.图片Base64互转 纯Base64 字符串 Data URL 常用代码片段', href: 'tools/base64-image/index.html', category: '图像' },
    { name: '多功能美术画板', emoji: '🎨', desc: '10.笔刷类型 形状与擦除 手绘风 贴纸与文字 画布背景 操作 导出', href: 'tools/draw/index.html', category: '图像' },
    { name: '像素画点阵画板', emoji: '🖌️', desc: '11.像素画 拼豆图纸 十字绣 色板量化 色号统计 网格坐标导出', href: 'tools/pixel-tool/index.html', category: '图像' },
    { name: '高级矢量图白板', emoji: '📐', desc: '12.涂鸦 钢笔 矩形 圆形 三角 直线 文字 图片 布尔 网格 快捷键', href: 'tools/vector-board/index.html', category: '图像' },
    { name: '矢量图形格式化', emoji: '🔷', desc: '13.代码编辑 格式化 压缩 清理优化 转DataURI 预览 提取颜色', href: 'tools/svg-tool/index.html', category: '图像' },
    { name: '字体预览与解析', emoji: '🔤', desc: '14.上传字体 文本段落 字号规范表 字符集概览 提取CSS 导出图', href: 'tools/font-tool/index.html', category: '图像' },
    { name: '页面标尺与网格', emoji: '📏', desc: '15.全屏直尺 底图与标注 网格设置 标尺与辅助线 测距统计 取色', href: 'tools/ruler-tool/index.html', category: '图像' },
    { name: '网站图标生成器', emoji: '🏷️', desc: '16.从图片文字生成 缩放模式 滤镜效果 背景颜色 整体圆角 预览', href: 'tools/favicon-generator/index.html', category: '图像' },
    { name: '占位文本生成器', emoji: '🗒️', desc: '17.基础设置 自定义词源 标签包裹 行内修饰 预览 复制源码文本', href: 'tools/lorem-ipsum/index.html', category: '文档' },
    { name: '简历制作生成器', emoji: '📋', desc: '18.一键随机 上传头像 Markdown编辑 Tab缩进 主题色', href: 'tools/resume-maker/index.html', category: '文档' },
    { name: '简体繁体转换器', emoji: '🔄', desc: '19.实时转换 标点转全角 交换 词典 导入文件 导出结果 处理', href: 'tools/zh-convert/index.html', category: '文档' },
    { name: '英汉词典查看器', emoji: '📖', desc: '20.前缀 包含 精确 模糊纠错搜索 卡片复习 随机词 生词 历史', href: 'tools/dictionary/index.html', category: '文档' },
    { name: '汉字拼音转换器', emoji: '🗣️', desc: '21.声调模式 实时转换 导入文件 导出结果 去首尾空格 删除空行', href: 'tools/pinyin/index.html', category: '文档' },
    { name: '电子文档转换器', emoji: '📄', desc: '22.合并PDF 拆分提取 旋转删除页面 添加页码水印 文档图互转', href: 'tools/pdf/index.html', category: '文档' },
    { name: '结构化数据工具', emoji: '📦', desc: '23.转换与格式化 查询与校验 对比与视图 生成与拓展 输入 输出', href: 'tools/json-toolbox/index.html', category: '文档' },
    { name: '文本处理工具箱', emoji: '🔠', desc: '24.单文本处理 批量文件处理 (100种格式) 文本对比 输入输出', href: 'tools/text-toolbox/index.html', category: '文档' },
    { name: '字幕解析编辑器', emoji: '💬', desc: '25.文件操作 时间轴平移 查找与替换 格式互转 源码 可视化列表', href: 'tools/subtitle-tool/index.html', category: '文档' },
    { name: '模板渲染测试器', emoji: '🧾', desc: '26.填入示例 模板 数据上下文 实时预览 渲染 导入模板 数据', href: 'tools/template-tool/index.html', category: '文档' },
    { name: '书法字帖生成器', emoji: '📝', desc: '27.字体设置 字帖内容 排版与外观 导出生成 生成预览 导出打包', href: 'tools/calligraphy/index.html', category: '文档' },
    { name: '加解密与编解码', emoji: '🔐', desc: '28.哈希HMAC 对称 RSA非对称 编码 JWT URL 证书 动态口令', href: 'tools/crypto-tool/index.html', category: '开发' },
    { name: '正则与选择测试', emoji: '🔍', desc: '29.正则表达式 CSS选择器 XPath选择器 链接提取执行匹配', href: 'tools/regex-tool/index.html', category: '开发' },
    { name: '语言代码格式化', emoji: '🪄', desc: '30.两种格式化方法 格式化 极限压缩 复制 下载 清空 输入 输出', href: 'tools/code-formatter/index.html', category: '开发' },
    { name: '代码沙盒预览器', emoji: '💻', desc: '31.输入HTML CSS JS 预览 控制台 导出单文件HTML 打包ZIP', href: 'tools/code-sandbox/index.html', category: '开发' },
    { name: '开发辅助工具箱', emoji: '🛠️', desc: '32..gitignore JSON Cron表达式 时间代码生成 Nginx 格式化', href: 'tools/dev-tool/index.html', category: '开发' },
    { name: '网络与底层工具', emoji: '🌐', desc: '33.CIDR 子网计算 UA 浏览器检测 HTTP状态码 URL参数解析', href: 'tools/net-tool/index.html', category: '开发' },
    { name: '文件压缩与解压', emoji: '🗜️', desc: '34.文件打包 .zip .tar .gz 解压 ZIP 文件 文本 Gzip 压缩 解压', href: 'tools/zip-tool/index.html', category: '开发' },
    { name: '前端测速模拟器', emoji: '🚀', desc: '35.网络预设 带宽 (Mbps) RTT 延迟 (ms) 最大并发数 资源列表', href: 'tools/speed-sim-tool/index.html', category: '开发' },
    { name: '浏览器存储查看', emoji: '🗄️', desc: '36.LocalStorage SessionStorage Cookie 导入', href: 'tools/storage-tool/index.html', category: '开发' },
    { name: '爬虫规则解析器', emoji: '🤖', desc: '37.robots.txt解析 Sitemap提取 解析与测试 提取复制结果 下载', href: 'tools/robots-tool/index.html', category: '开发' },
    { name: '订阅源处理工具', emoji: '📡', desc: '38.RSS / Atom 解析 OPML 订阅源提取 卡片视图 JSON 源码', href: 'tools/rss-tool/index.html', category: '开发' },
    { name: '屏幕录制播放器', emoji: '🎥', desc: '39.录制麦克风 录制系统声音 3 秒倒计时 画质 录制 暂停 停止', href: 'tools/screen-recorder/index.html', category: '媒体' },
    { name: '视频转动态图片', emoji: '🎬', desc: '40.上传视频 截取设置 处理与滤镜 导出格式 提取序列帧 下载包', href: 'tools/video-to-gif/index.html', category: '媒体' },
    { name: '白噪音与自然音', emoji: '🎧', desc: '41.场景深度专注 雨夜助眠 治愈森林 咖啡馆 冥想空间 宇宙深空', href: 'tools/white-noise/index.html', category: '媒体' },
    { name: '文字云生成工具', emoji: '☁️', desc: '42.输入文本 字体设置 形状与背景 排版与配色 词频十 导出设置', href: 'tools/wordcloud/index.html', category: '媒体' },
    { name: '实时频谱录音机', emoji: '🎙️', desc: '43.录音 暂停 停止 码率 128 256 320kbps 视觉 波形 频谱', href: 'tools/audio-recorder/index.html', category: '媒体' },
    { name: '流程图实时渲染', emoji: '🧠', desc: '44.流程 时序 脑 甘特 状态 类 实体关系 饼图 三种主题 渲染', href: 'tools/mermaid-tool/index.html', category: '媒体' },
    { name: '饼状图生成预览', emoji: '📉', desc: '45.折线 柱状 饼 环形 雷达 极地区域 气泡 散点图 三种主题渲染', href: 'tools/chart-tool/index.html', category: '媒体' },
    { name: '乐器调音节拍器', emoji: '🎸', desc: '46.吉他 乌克丽丽 贝斯 大小提琴 曼陀林 班卓琴 节拍器四音色', href: 'tools/tuner-metronome/index.html', category: '媒体' },
    { name: '音频编辑处理器', emoji: '🎵', desc: '47.播放 暂停 倒放 变速 缩放 音量 裁剪 设置起点终点 导出WAV', href: 'tools/audio-tool/index.html', category: '媒体' },
    { name: '高级音频合成器', emoji: '🎹', desc: '48.十一种乐器 自定义波形 音量 包络 效果器 录音 节拍器 八度', href: 'tools/audio-synth/index.html', category: '媒体' },
    { name: '知识关系网络图', emoji: '🗺️', desc: '49.渲染引擎 视图设置 搜索与操作 数据源(JSON) 应用数据渲染', href: 'tools/network-graph/index.html', category: '媒体' },
    { name: '动画特效预览器', emoji: '🎞️', desc: '50.动画信息 播放设置 播放速度x 循环播放 渲染引擎 预览背景', href: 'tools/lottie-tool/index.html', category: '媒体' },
    { name: '电子印章生成器', emoji: '📮', desc: '51.印章形状 主文字 印泥颜色 中心图案 边框样式 底部文字', href: 'tools/seal/index.html', category: '办公' },
    { name: '代码截图美化器', emoji: '📸', desc: '52.代码语言 主题配色 窗口外观 排版调整 水印设置 背景渐变', href: 'tools/code-screenshot/index.html', category: '办公' },
    { name: '标记文档编辑器', emoji: '📑', desc: '53.Markdown 插入目录 全屏预览 导出 .md HTML Word PDF', href: 'tools/markdown-tool/index.html', category: '办公' },
    { name: '表格解析与处理', emoji: '📊', desc: '54.导入与新建 CSV 分隔符 编辑 导出 CSV JSON xlsx .md', href: 'tools/table-tool/index.html', category: '办公' },
    { name: '办公文档自动化', emoji: '📂', desc: '55.导入文档 导出与转换 默认排版 A4 夜间 极简 源码预览模式', href: 'tools/doc-automation/index.html', category: '办公' },
    { name: '待办清单优先级', emoji: '✅', desc: '56.添加 搜索 手动排序 最新创建 按优先级 按到期日 导入导出', href: 'tools/todo/index.html', category: '生活' },
    { name: '习惯打卡热力图', emoji: '🔥', desc: '57.今日完成 当前最长连续 习惯总数 累计打卡 添加习惯 点打卡', href: 'tools/habit/index.html', category: '生活' },
    { name: '倒数日与纪念日', emoji: '📅', desc: '58.添加重要日子 事件名称 目标日期 类型 备注 添加事件 全部', href: 'tools/countdown/index.html', category: '生活' },
    { name: '年龄人生计算器', emoji: '🎂', desc: '59.开始计算 下一个生日 人生进度条 人生周历 重要年龄里程碑', href: 'tools/age/index.html', category: '生活' },
    { name: '平均绩点计算器', emoji: '🎓', desc: '60.评分制度 跨学期累计GPA 成绩分布 当前学期课程 目标反推', href: 'tools/gpa/index.html', category: '生活' },
    { name: '贷款组合计算器', emoji: '🏦', desc: '61.类型 金额 年利率 期限 还款方式 公积金 快捷利率 提前还款', href: 'tools/loan/index.html', category: '生活' },
    { name: '投资复利计算器', emoji: '💰', desc: '62.本金 定投 收益率 年限 频率 通胀率 管理费率 增长率 目标', href: 'tools/investment/index.html', category: '生活' },
    { name: '百分占比计算器', emoji: '💯', desc: '63.求结果 求百分比 变化率 折扣价 分账 增长率 税额 成本价', href: 'tools/percentage/index.html', category: '生活' },
    { name: '多城市时区转换', emoji: '🌍', desc: '64.世界时钟 时区转换 会议规划器 小时 显示秒 紧凑 相对时间', href: 'tools/world-clock/index.html', category: '生活' },
    { name: '健康指标计算器', emoji: '💪', desc: '65.性别 年龄 身高 体重 活动水平 目标 静息心率 收缩压 血糖', href: 'tools/health/index.html', category: '生活' },
    { name: '单词卡片闪记器', emoji: '📇', desc: '66.英语七大词库 日文 JLPT 韩语 TOPIK 随机 学习 选择 拼写', href: 'tools/word-card/index.html', category: '生活' },
    { name: '打字速度统计器', emoji: '🏎️', desc: '67.中英文 文本 等级 限时 限字 WPM 字符/分 正确率 连击 秒', href: 'tools/typing-test/index.html', category: '生活' },
    { name: '计算器工具合集', emoji: '🧮', desc: '68.数学科学计算器等11种 金融房贷计算等9种 日常折扣等5种', href: 'tools/calc-toolbox/index.html', category: '生活' },
    { name: '时间日期工具箱', emoji: '🕒', desc: '69.时间戳 日期 多时区 世界时钟 时间分析 农历 年龄 计时器', href: 'tools/time-date-tool/index.html', category: '生活' },
    { name: '单位与进制转换', emoji: '⚖️', desc: '70.进制转换 单位换算 数字 字符编码 颜色URL Base64编解码', href: 'tools/unit-tool/index.html', category: '生活' },
    { name: '时间与计时工具', emoji: '⏱️', desc: '71.当前时间 久坐提醒 秒表 普通目标倒计时 番茄钟专注 统计', href: 'tools/sitting-reminder/index.html', category: '生活' },
    { name: '计划任务解析器', emoji: '⏰', desc: '72.字段拆解 描述 未来执行时间 未来24小时分布 时间匹配测试', href: 'tools/cron-tool/index.html', category: '生活' },
    { name: '颜色处理工具箱', emoji: '🌈', desc: '73.颜色转换 对比度 色盲模拟 双色混合器 渐变色 配色 色阶', href: 'tools/color-tool/index.html', category: '设计' },
    { name: '样式特效生成器', emoji: '🎛️', desc: '74.圆角 渐变 毛玻璃 滤镜 变换 文本渐变 Flex Grid 按钮 滚动条', href: 'tools/css-tool/index.html', category: '设计' },
    { name: '动态特效生成器', emoji: '💫', desc: '75.原生CSS 动画 GSAP Anime 动效 搜索CSS动画 收藏 分享', href: 'tools/css-animation/index.html', category: '设计' },
    { name: '文件哈希校验器', emoji: '🛡️', desc: '76.MD5 SHA-1 SHA-256 SHA-384 SHA-512 CRC32 验证计算', href: 'tools/file-hash/index.html', category: '安全' },
    { name: '本地加密记事本', emoji: '🔒', desc: '77.笔记本 回收站 预览 编辑 导出.md 自动保存 自动锁定 导入', href: 'tools/notepad-tool/index.html', category: '安全' },
    { name: '图片隐写与处理', emoji: '🕵️', desc: '78.隐藏提取信息 上传图片 输入隐藏的文本 LSB深度 加密密码', href: 'tools/steganography/index.html', category: '安全' },
    { name: '端口与编码字典', emoji: '📚', desc: '79.九种网络端口 七大洲国家代码 五大洲国际区号 分享链接', href: 'tools/dict-tool/index.html', category: '安全' },
    { name: '数据密码生成器', emoji: '🆔', desc: '80.ID&密钥 Mock数据 批量生成 安全密码 生成数据密码短语', href: 'tools/generator-tool/index.html', category: '数据' },
    { name: '随机数据工具箱', emoji: '🎲', desc: '81.随机数据 抽奖 骰子 文本占位 哈希编码 随机值 历史记录', href: 'tools/mock-tool/index.html', category: '数据' },
    { name: '码生成识别工具', emoji: '📱', desc: '82.生成和下载二维码 识别二维码和条形码 生成和下载条形码', href: 'tools/code-tool/index.html', category: '数据' },
    { name: '外设与硬件测试', emoji: '⌨️', desc: '83.键盘 鼠标 屏幕坏点与漏光 麦克风 扬声器左右声道 摄像头', href: 'tools/hardware-test/index.html', category: '硬件' },
    { name: '硬件串口调试器', emoji: '🔌', desc: '84.连接设置 波特率 数据 停止 校验位 流控 显示设置 快捷宏', href: 'tools/serial-tool/index.html', category: '硬件' },
    { name: '幸运抽奖大转盘', emoji: '🎡', desc: '85.抽奖名单 打乱顺序 去重 选项 快速抽取 历史记录 导出TXT', href: 'tools/wheel/index.html', category: '趣味' },
    { name: '全功能数学绘图', emoji: '📈', desc: '86.显函数 导数对比 参数方程 极坐标 隐函数 向量场 3D曲面', href: 'tools/math-plot/index.html', category: '趣味' },
    { name: '图标符号表情库', emoji: '🔣', desc: '87.表情 人物 动物 食物 活动 旅行 物品 符号 旗帜 开发 颜文字', href: 'tools/icon-tool/index.html', category: '趣味' },
    { name: '生辰历法计算器', emoji: '📆', desc: '88.排盘 易数 黄历宜忌 塔罗抽牌 八宅风水 星座本命 生肖年龄', href: 'tools/calculate/index.html', category: '趣味' },
    { name: '数据库格式美化', emoji: '🗃️', desc: '89.多方言 关键字大小写 缩进 换行 压缩 复制 下载 撤销重做', href: 'tools/sql-formatter/index.html', category: '开发' },
    { name: '特殊文本生成器', emoji: '✨', desc: '90.花体字 粗斜体 装饰边框 全角半角 一键复制 实时生成', href: 'tools/fancy-text/index.html', category: '文档' },
    { name: '目录树生成工具', emoji: '🌳', desc: '91.目录树 缩进解析 文件夹导入 多风格 一键复制 导出下载', href: 'tools/dir-tree/index.html', category: '开发' },
    { name: '坐标距离计算器', emoji: '🧭', desc: '92.经纬距离 方位角 坐标系转换 面积计算 批量处理 导出', href: 'tools/geo-distance/index.html', category: '生活' },
    { name: '数学公式编辑器', emoji: '📜', desc: '93.公式编辑 实时预览 SVG导出 模板库 符号面板 复制下载', href: 'tools/math-editor/index.html', category: '文档' },
    { name: '证件号码校验器', emoji: '🎫', desc: '94.身份证 银行卡 手机号 信用代码 ISBN VIN 校验', href: 'tools/id-validator/index.html', category: '安全' },
    { name: '发票收据生成器', emoji: '🧾', desc: '95.发票 收据 报价单 自动计算 打印导出 模板保存', href: 'tools/invoice-generator/index.html', category: '办公' },
    { name: '物理沙盒模拟器', emoji: '📌', desc: '96.物理沙盒 碰撞模拟 拖拽 重力 弹球 趣味', href: 'tools/physics-sandbox/index.html', category: '趣味' },
    { name: '太阳系三维探索', emoji: '🪐', desc: '97.三维太阳系 行星公转 视角拖拽 轨道标签 时间加速', href: 'tools/solar-system/index.html', category: '趣味' },
    { name: '矢量图标浏览器', emoji: '🎯', desc: '98.矢量图标 搜索分类 多风格 颜色调节 复制SVG 导出PNG', href: 'tools/vector-icons/index.html', category: '设计' },
    { name: '金融图表分析器', emoji: '💹', desc: '99.K线图 技术指标 均线MACD 成交量 数据导入 高清导出', href: 'tools/finance-chart/index.html', category: '数据' },
    { name: '三维模型查看器', emoji: '🧊', desc: '100.3D模型 STL OBJ 材质灯光 线框 旋转截图', href: 'tools/model-viewer/index.html', category: '设计' },
    { name: '图片差异对比器', emoji: '🪞', desc: '101.双图对比 差异高亮 卷帘滑动 叠加闪烁 阈值调节 导出', href: 'tools/image-diff/index.html', category: '图像' },
    { name: '荣誉证书生成器', emoji: '🏅', desc: '102.荣誉证书 奖状模板 印章签名 批量生成 高清导出', href: 'tools/certificate-maker/index.html', category: '办公' },
    { name: '幻灯片生成工具', emoji: '🖥️', desc: '103.Markdown幻灯片 多主题 转场动画 全屏演示 导出HTML', href: 'tools/slides-maker/index.html', category: '办公' },
    { name: '元标签生成工具', emoji: '🔖', desc: '104.SEO元标签 OG卡片 Twitter卡片 结构化数据 代码生成', href: 'tools/meta-tags-generator/index.html', category: '开发' },
    { name: '类型声明生成器', emoji: '🧬', desc: '105.JSON转TypeScript 接口生成 嵌套数组 可选只读 复制下载', href: 'tools/type-generator/index.html', category: '开发' },
    { name: '数据脱敏处理器', emoji: '🎭', desc: '106.数据脱敏 手机身份证 邮箱银行卡 批量CSV 规则自定义', href: 'tools/data-masker/index.html', category: '数据' },
    { name: '图案背景生成器', emoji: '🌄', desc: '107.SVG平铺图案 无缝背景 几何花纹 CSS代码 矢量导出', href: 'tools/pattern-bg/index.html', category: '设计' },
    { name: '邮件签名生成器', emoji: '📧', desc: '108.邮件签名 HTML模板 名片排版 社交链接 一键复制', href: 'tools/email-signature/index.html', category: '办公' },
    { name: '烟花特效生成器', emoji: '🎆', desc: '109.烟花特效 粒子动画 文字烟花 点击燃放 录屏导出', href: 'tools/fireworks/index.html', category: '趣味' },
    { name: '课程表生成工具', emoji: '🏫', desc: '110.课程表 节次时间 单双周 自动配色 导出PDF PNG', href: 'tools/timetable-maker/index.html', category: '办公' },
    { name: '数据路径查询器', emoji: '🔎', desc: '111.JSONPath JMESPath 路径查询 表达式测试 结果导出', href: 'tools/jsonpath-query/index.html', category: '开发' }
  ];

  /* ================= 路径处理 ================= */
  var basePath = window.location.pathname;
  if (basePath.endsWith('.html')) {
    basePath = basePath.substring(0, basePath.lastIndexOf('/') + 1);
  } else if (!basePath.endsWith('/')) {
    basePath += '/';
  }
  if (window.location.protocol === 'file:') basePath = '';

  function resolveHref(href) {
    if (!href || href === '#') return 'javascript:void(0)';
    if (/^(https?:|mailto:|javascript:)/i.test(href)) return href;
    return basePath + href;
  }

  /* ================= 常量与状态 ================= */
  var RECENT_KEY = 'home_recent_tools_v1';
  var MAX_RECENT = 12;
  var INITIAL_BATCH = 52;     // 首屏 52 个
  var LOAD_STEP = 52;         // 每次加载最多 52 个
  var SEARCH_DEBOUNCE = 120;

  var search = document.getElementById('search');
  var tabsEl = document.getElementById('tabs');
  var gridEl = document.getElementById('grid');
  var emptyEl = document.getElementById('empty');
  var loadMoreBtn = document.getElementById('loadMore');
  var recentSection = document.getElementById('recentSection');
  var recentList = document.getElementById('recentList');
  var recentClear = document.getElementById('recentClear');
  var stickyEl = document.getElementById('homeSticky');

  var activeCat = 'all';
  var query = '';
  var shownCount = 0;
  var recentListData = [];

  /* ================= 数据预处理 ================= */
  var toolsIndexed = TOOLS.map(function (t, idx) {
    var searchText = [
      t.name,
      t.desc,
      t.category,
      t.emoji
    ].join(' ').toLowerCase();
    return {
      raw: t,
      idx: idx,
      nameLower: String(t.name || '').toLowerCase(),
      searchText: searchText,
      href: resolveHref(t.href)
    };
  });

  /* ================= 最近使用 ================= */
  function loadRecent() {
    try {
      var arr = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (Array.isArray(arr)) recentListData = arr.filter(Boolean).slice(0, MAX_RECENT);
    } catch (e) {
      recentListData = [];
    }
  }

  function saveRecent() {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentListData.slice(0, MAX_RECENT)));
    } catch (e) {}
  }

  function pushRecent(tool) {
    if (!tool) return;
    var href = tool.href;
    recentListData = recentListData.filter(function (item) {
      return item.href !== href;
    });
    recentListData.unshift({
      name: tool.name,
      emoji: tool.emoji,
      href: href,
      category: tool.category
    });
    if (recentListData.length > MAX_RECENT) {
      recentListData.length = MAX_RECENT;
    }
    saveRecent();
    renderRecent();
  }

  function renderRecent() {
    if (!recentSection || !recentList) return;
    if (!recentListData.length) {
      recentSection.hidden = true;
      recentList.innerHTML = '';
      return;
    }
    recentSection.hidden = false;
    recentList.innerHTML = recentListData.map(function (t) {
      return '<a class="recent-chip" href="' + escapeAttr(t.href) + '">' +
        '<span class="emoji">' + escapeHtml(t.emoji) + '</span>' +
        '<span class="name">' + escapeHtml(t.name) + '</span>' +
        '</a>';
    }).join('');
  }

  if (recentClear) {
    recentClear.addEventListener('click', function () {
      recentListData = [];
      saveRecent();
      renderRecent();
    });
  }

  /* ================= 分类 Tabs ================= */
  function buildTabs() {
    var catCount = { all: TOOLS.length };
    TOOLS.forEach(function (t) {
      var c = t.category || '其他';
      catCount[c] = (catCount[c] || 0) + 1;
    });

    var cats = ['all'];
    TOOLS.forEach(function (t) {
      var c = t.category || '其他';
      if (cats.indexOf(c) === -1) cats.push(c);
    });

    tabsEl.innerHTML = cats.map(function (c) {
      var label = c === 'all' ? '全部' : c;
      var active = c === activeCat ? ' active' : '';
      return '<button type="button" class="' + active.trim() + '" data-cat="' + escapeAttr(c) + '">' +
        escapeHtml(label) + '<span class="count">' + (catCount[c] || 0) + '</span>' +
        '</button>';
    }).join('');
  }

  /* ================= 卡片生成 ================= */
  function buildCardEl(tool) {
    var a = document.createElement('a');
    a.className = 'card';
    a.href = tool.href;
    a.dataset.cat = tool.category || '其他';
    a.dataset.search = tool.searchText;
    a.dataset.idx = String(tool.idx);

    if (tool.href === 'javascript:void(0)') {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        alert('🚧 该工具正在开发中，敬请期待！');
      });
    }

    var emojiEl = document.createElement('span');
    emojiEl.className = 'emoji';
    emojiEl.textContent = tool.raw.emoji;

    var nameEl = document.createElement('span');
    nameEl.className = 'name';
    nameEl.textContent = tool.raw.name;

    var descEl = document.createElement('span');
    descEl.className = 'desc';
    descEl.textContent = tool.raw.desc;

    a.appendChild(emojiEl);
    a.appendChild(nameEl);
    a.appendChild(descEl);

    a.addEventListener('click', function () {
      if (tool.href !== 'javascript:void(0)') {
        pushRecent({
          name: tool.raw.name,
          emoji: tool.raw.emoji,
          href: tool.href,
          category: tool.raw.category
        });
      }
    });

    return a;
  }

  /* ================= 搜索与筛选 ================= */
  function applyFilterAndSort() {
    var q = query.trim().toLowerCase();

    var list = toolsIndexed.filter(function (tool) {
      if (activeCat !== 'all' && (tool.raw.category || '其他') !== activeCat) {
        return false;
      }
      if (!q) return true;
      return tool.searchText.indexOf(q) !== -1;
    });

    if (q) {
      list.sort(function (a, b) {
        var aNameIdx = a.nameLower.indexOf(q);
        var bNameIdx = b.nameLower.indexOf(q);
        var aScore = 3;
        var bScore = 3;
        if (a.nameLower === q) aScore = 0;
        else if (aNameIdx === 0) aScore = 1;
        else if (aNameIdx > 0) aScore = 2;

        if (b.nameLower === q) bScore = 0;
        else if (bNameIdx === 0) bScore = 1;
        else if (bNameIdx > 0) bScore = 2;

        if (aScore !== bScore) return aScore - bScore;
        return a.idx - b.idx;
      });
    } else {
      list.sort(function (a, b) { return a.idx - b.idx; });
    }

    return list;
  }

  function highlight(text, q) {
    if (!q) return escapeHtml(text);
    var lower = String(text).toLowerCase();
    var ql = q.toLowerCase();
    var idx = lower.indexOf(ql);
    if (idx === -1) return escapeHtml(text);
    var before = text.slice(0, idx);
    var hit = text.slice(idx, idx + q.length);
    var after = text.slice(idx + q.length);
    return escapeHtml(before) + '<mark>' + escapeHtml(hit) + '</mark>' + escapeHtml(after);
  }

  /* ================= 列表渲染（52 分块） ================= */
  function renderList(reset) {
    var list = applyFilterAndSort();

    if (reset) {
      gridEl.innerHTML = '';
      shownCount = 0;
    }

    var batch = reset ? INITIAL_BATCH : LOAD_STEP;
    var start = shownCount;
    var end = Math.min(list.length, start + batch);

    if (end > start) {
      var frag = document.createDocumentFragment();
      for (var i = start; i < end; i++) {
        var tool = list[i];
        var card = buildCardEl(tool);
        if (query) {
          card.querySelector('.name').innerHTML = highlight(tool.raw.name, query);
          card.querySelector('.desc').innerHTML = highlight(tool.raw.desc, query);
        }
        frag.appendChild(card);
      }
      gridEl.appendChild(frag);
      shownCount = end;
    }

    // 加载更多按钮
    if (shownCount < list.length) {
      loadMoreBtn.hidden = false;
      var remain = list.length - shownCount;
      loadMoreBtn.textContent = '加载更多（剩余 ' + remain + ' 个）';
    } else {
      loadMoreBtn.hidden = true;
    }

    // 空状态
    if (list.length === 0) {
      emptyEl.hidden = false;
      emptyEl.textContent = query
        ? '没有找到包含「' + query + '」的工具'
        : '当前分类下没有工具';
    } else {
      emptyEl.hidden = true;
    }
  }

  /* ================= 事件绑定 ================= */
  var searchTimer = null;
  var composing = false;

  search.addEventListener('compositionstart', function () { composing = true; });
  search.addEventListener('compositionend', function () {
    composing = false;
    triggerSearch();
  });
  search.addEventListener('input', function () {
    if (!composing) triggerSearch();
  });

  function triggerSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      query = search.value.trim();
      renderList(true);
    }, SEARCH_DEBOUNCE);
  }

  tabsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-cat]');
    if (!btn) return;
    Array.prototype.forEach.call(tabsEl.children, function (b) {
      b.classList.toggle('active', b === btn);
    });
    activeCat = btn.dataset.cat;
    renderList(true);
  });

  loadMoreBtn.addEventListener('click', function () {
    renderList(false);
  });

  // 吸顶阴影
  if (stickyEl) {
    var onScroll = function () {
      var rect = stickyEl.getBoundingClientRect();
      stickyEl.classList.toggle('stuck', rect.top <= 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 快捷键
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
      search.select();
    } else if (e.key === 'Escape' && document.activeElement === search) {
      search.value = '';
      query = '';
      renderList(true);
    } else if (e.key === 'Enter' && document.activeElement === search) {
      var list = applyFilterAndSort();
      if (list.length > 0) {
        e.preventDefault();
        var first = list[0];
        pushRecent({
          name: first.raw.name,
          emoji: first.raw.emoji,
          href: first.href,
          category: first.raw.category
        });
        window.location.href = first.href;
      }
    }
  });

  /* ================= 辅助：转义 ================= */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/\n/g, ' ');
  }

  /* ================= 初始化 ================= */
  loadRecent();
  renderRecent();
  buildTabs();
  renderList(true);
})();