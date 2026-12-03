# Gemini 4 Live 升级核对

核对日期：2026-12-03。

实时对话默认模型从 `gemini-3.8-live` 升级为 `gemini-4-live`，实时语音翻译默认模型从 `gemini-3.5-live-translate-preview` 升级为 `gemini-4-live-translate`（与 Voice Spirit 的 Gemini 4 Live 升级对齐）。已有设置中的旧默认模型（2.5 / 3.1 / 3.5 / 3.8）在加载时自动迁移，下一次保存设置时写回；运行时也会对旧模型 ID 进行静默归一化；密钥、音色与自定义模型保持原值。支持直接填写 `models/...`，避免重复添加资源前缀。

## 官方调用方式

- **Gemini 4 Live (`gemini-4-live`)**：使用 AUDIO 响应和输出转写；不发送 thinkingConfig、旧 affective dialogue 配置或 proactiveAudio=false。当前代码符合这些要求。项目未声明工具，不涉及异步工具调用迁移。
- [WebSocket 协议](https://ai.google.dev/api/live)：继续使用 v1beta BidiGenerateContent；setup 是首帧，收到 setupComplete 才发送音频。转写与 realtimeInputConfig 位于 setup 层，音色和响应模态位于 generationConfig。文本使用明确的 user 角色和 turnComplete=true。
- [Live API 能力指南](https://ai.google.dev/gemini-api/docs/live-api/capabilities)：音频输入为 PCM16 单声道 16 kHz，输出为 24 kHz。保留自动 VAD 与客户端 audioStreamEnd 刷新；后续音频可以重新打开流。同一服务端消息中的所有音频分段和转写均须处理。
- [实时翻译指南](https://ai.google.dev/gemini-api/docs/live-api/live-translate)：翻译升级为 `gemini-4-live-translate`，translationConfig 位于 generationConfig；不发送角色指令和聊天音色。转写位置遵循上面的 WebSocket 协议。

## 推送前核对

验证覆盖：升级后设置页与实际引擎均使用 `gemini-4-live` / `gemini-4-live-translate`；已保存的旧模型（2.5 / 3.1 / 3.5 / 3.8，含 `models/` 前缀）自动迁移且密钥和音色保留；自定义模型不被改写；多段音频、输入转写、输出转写与完成标记同时到达；思考文本不进入语音字幕；打断残留被抑制且下一轮音频恢复；静音麦克风不触发空提交；拒绝密钥不改用其他账户。
