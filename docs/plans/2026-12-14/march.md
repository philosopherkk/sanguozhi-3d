# 執行計畫（2026-12-14）— 行軍線（行軍線少於五條的國家包）

本檔由 `scripts/gen_work_orders.mjs` 產生，供排程代理 `march` 領單執行。

工作規則：
1. 路線 year 必須是該包既有事件的年份（country_check 的 wiring 檢查會核對）。
2. 陸路不得入海、海路須加註海線口徑；出處不具名者不收。
3. 做完即跑該行驗收（含 check_route_landmarks.py），exit 0 後把 `☐` 改 `☑` 並提交。

☐ src/countries/egypt/egislamicPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/egypt/egislamicPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/egypt/egmodernPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/egypt/egmodernPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/egypt/egpharaonicPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/egypt/egpharaonicPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/egypt/egptolemaicPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/egypt/egptolemaicPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iran/irislamicPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iran/irislamicPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iran/irmodernPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iran/irmodernPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iran/irpersiaPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iran/irpersiaPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iran/irsafavidPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iran/irsafavidPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iraq/iqabbasidPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iraq/iqabbasidPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iraq/iqmesopotamiaPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iraq/iqmesopotamiaPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iraq/iqmodernPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iraq/iqmodernPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/iraq/iqottomanPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/iraq/iqottomanPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/turkey/trancientPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/turkey/trancientPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/turkey/trottomanPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/turkey/trottomanPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/turkey/trrepublicPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/turkey/trrepublicPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/turkey/trseljukPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/turkey/trseljukPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
