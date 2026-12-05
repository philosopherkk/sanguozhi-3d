# 執行計畫（2026-12-05）— 內容加厚

本軌道本日**不出逐條工作單**，理由記喺度免得下一輪又一邊猜一邊做：

1. 加厚嘅真正佇列仲未見底：`node scripts/audit_event_depth.mjs --todo=8`（本日記帳 283 條：中學生 141／大學生 142）。
   排程嗰支照舊路做呢個佇列即可，唔使等本檔派單。
2. 逐條斷言呢把尺**暫時量唔到 `src/imperial/data/*`**：`scripts/audit_reading_layers.mjs --require=<檔>:<物件名>#<key>:<層>:<最少字>`
   要求 `<key>: {` 呢種物件鍵（四國 pack 嘅 `READINGS`／`DETAILS` 先係），而 imperial pack 係陣列元素
   （`{ id: 'cw-1946-01', university: '…' }`），無 `<key>: {` 可錨。2026-12-05 實測：
   以 `:READINGS#cw-1946-01:university:60` 斷言，即印「物件『READINGS』喺呢支檔搵唔到」——
   呢種行寫落本檔係**假紅**（把門檻放到 60 字都照樣紅），會令代理補錯嘢都湊唔到綠。
   要俾 imperial pack 出逐條單，要先俾 `audit_reading_layers.mjs` 識得「陣列元素之 `id:` 錨定」並附自測（壞例必紅、好例必綠），
   呢項屬工具缺口，交雲端那層做，唔准代理自己改尺。
3. 已剔除嘅 58 條（同檔同層同一句 ≥3 事件嘅系列級方法註記）照舊唔算工作單：要加厚就補真正內容，湊字即退化。

四國 pack（`src/countries/*/*Pack.ts`）嘅逐條斷言係有效嘅，要出單就用：
`node scripts/audit_reading_layers.mjs --require=src/countries/<國>/<檔>.ts:READINGS#<key>:<university|secondary|elementary>:<最少字>`
（寫單之前必須即時跑一次，確認**而家係紅**；再把門檻放低一檔確認**會綠**，兩邊都過先寫得落喺度。）
