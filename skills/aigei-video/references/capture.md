# 真实采集爱给网素材（生成 `capture.json`）
```powershell
node skills/aigei-video/cli.mjs capture --queries work/<jobId>/queries.json --work work/<jobId>
```
确保专用 Chrome（`http://127.0.0.1:9223`）已运行（在独立测试配置下启动 Chrome 并开启本机调试端口，勿连接个人浏览器）。

每条记录按 capture.json 路径和 assetId 共同定位。先核对原始搜索记录和详情页，保留检索词、作者、许可和 SHA-256。画面不得露出账号。重复操作优先复用已核验的素材与同一后台标签页。
