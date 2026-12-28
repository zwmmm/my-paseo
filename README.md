# My Paseo

My Paseo 根据首条消息自动生成中文工作区标题。选中聊天中的一句话，点击「引用」就能接着追问。桌面端还可以调整左右侧栏和终端留白。

[观看 29 秒横版宣传片（MP4）](https://cdn.jsdelivr.net/gh/zwmmm/my-paseo@8e3aaea4c239e4870a36b489ca4a1a9ee9ae2c41/assets/promo/demo-zh-CN.mp4) · [在 Paseo 插件市场下载](https://paseo.sh/plugins/zwmmm/mypaseo)

<table>
  <tr>
    <td width="33%" align="center"><a href="assets/promo/auto-title.jpg"><img src="assets/promo/auto-title.jpg" alt="根据首条消息生成中文工作区标题"></a><br>自动生成中文标题</td>
    <td width="33%" align="center"><a href="assets/promo/quote-zh-CN.png"><img src="assets/promo/quote-zh-CN.png" alt="选中聊天原文并点击引用，将选段附到输入框"></a><br>划词引用</td>
    <td width="33%" align="center"><a href="assets/promo/cover-zh-CN.png"><img src="assets/promo/cover-zh-CN.png" alt="My Paseo 宣传图，展开右栏，聊天不挤"></a><br>功能概览</td>
  </tr>
  <tr>
    <td align="center"><a href="assets/promo/chat-narrow.jpg"><img src="assets/promo/chat-narrow.jpg" alt="窗口宽度固定时，右侧栏挤窄会话区"></a><br>固定窗口下的会话</td>
    <td align="center"><a href="assets/promo/right-open.jpg"><img src="assets/promo/right-open.jpg" alt="桌面空间足够时，窗口随右侧栏展开而加宽"></a><br>展开右栏，保留会话宽度</td>
    <td align="center"><a href="assets/promo/right-closed.jpg"><img src="assets/promo/right-closed.jpg" alt="关闭右侧栏时，窗口只减去此前增加的宽度"></a><br>收起右栏，窗口回缩</td>
  </tr>
  <tr>
    <td align="center"><a href="assets/promo/navigation.jpg"><img src="assets/promo/navigation.jpg" alt="紧凑模式关闭时，左侧导航项逐行排列"></a><br>默认左侧栏</td>
    <td align="center"><a href="assets/promo/compact.jpg"><img src="assets/promo/compact.jpg" alt="导航项收为顶部图标，显示更多工作区"></a><br>紧凑左侧栏</td>
    <td align="center"><a href="assets/promo/marketplace.jpg"><img src="assets/promo/marketplace.jpg" alt="在 Paseo 插件市场搜索 My Paseo 下载"></a><br>插件市场下载</td>
  </tr>
</table>

## 音视频预览

在桌面或 Web 端打开文件，选择 My Paseo 的音频或视频面板。两者共用底部控制条，可拖动进度、调倍速和静音。音频支持循环和点击波形定位，视频支持全屏并按原比例完整显示。

- 音频支持 MP3、M4A、WAV、AAC、OGG、Opus、FLAC。视频支持 MP4、M4V、WebM、MOV。能否播放取决于当前设备和浏览器的解码能力。
- 主题色、字号和字体跟随 Paseo。预览使用宿主文件 URL 和原生媒体元素，不需要外部播放器或转码服务。
- 超过 10 分钟或 24 MiB 的音频跳过波形分析。波形不可用时仍可使用底部进度条。流式音频不额外下载整首文件生成波形。

### 大文件播放

默认对 8 MiB 及以上的工作区媒体尝试分段播放。服务端用 Mediabunny 读取本地索引与压缩帧，MP4 重新封装为分片 MP4，MP3 直接传送音频帧。通过 Paseo 二进制 RPC 按需拉取，每次最多 512 KiB。客户端通过 Media Source Extensions 缓冲，继续使用原生 HTML 播放器。无需公网端口或 FFmpeg 服务。

- 播放时预取约 15 秒，暂停时停止继续预取（至少保留一个可解码的片段）。拖到未缓冲处时重新定位，视频从附近的关键帧开始。实际大小受码率和关键帧间隔影响。
- 仅分段读取工作区内的普通文件。WAV、不支持分片的格式、无可用时长或当前客户端不支持的编码，需手动选择加载完整文件。分片大小不代表整个解码器的内存上限。

## 功能与设置

在 Web 或桌面端点击会话顶部的相机按钮即可分享对话截图。默认选中最近一轮问答。将鼠标移到起点消息上，点击右上角的勾选列表图标，即可从这条消息选到最后一条。新范围会替换原有选择，可点击「撤销」恢复。也可逐条勾选、加载更早的消息、切换背景和深浅色，再复制图片或保存 PNG。图片在本地生成，只包含选中的问题和每轮最后一条助手正文。问题保留原文，回答按 Markdown 排版，支持标题、强调、列表、引用、代码和表格。远程图片仅显示替代文字。分享前请检查正文中的敏感信息。

桌面端展开右侧栏时，My Paseo 会尝试加宽窗口，尽量保留会话区宽度。收起右侧栏时，窗口只减去此前增加的宽度。

标题设置支持用正则匹配会话 ID 和元数据键名，命中后跳过重命名。每行可配置一条规则。

在 Paseo 0.21 桌面端开启「紧凑左侧栏」后，只有图标和名称的导航项会以图标形式排在顶部加号右侧。放不下的图标会在下方换行。在 **设置 → 插件 → My Paseo → 终端** 中可设置终端四边的内边距，默认为 8 像素，填入 0 可取消留白。

需要 Paseo 0.17.5 或更高版本。划词引用需要 Web 或桌面客户端；多个聊天窗口同时可见时不可用。原 title-style 设置不会自动迁移；启用本插件的标题功能前，请停用原插件以避免重复生成。
