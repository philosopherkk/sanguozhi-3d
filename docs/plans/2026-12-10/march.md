# 執行計畫（2026-12-10）— 行軍線（行軍線少於五條的國家包）

本檔由 `scripts/gen_work_orders.mjs` 產生，供排程代理 `march` 領單執行。

工作規則：
1. 路線 year 必須是該包既有事件的年份（country_check 的 wiring 檢查會核對）。
2. 陸路不得入海、海路須加註海線口徑；出處不具名者不收。
3. 做完即跑該行驗收（含 check_route_landmarks.py），exit 0 後把 `☐` 改 `☑` 並提交。

☐ src/countries/thailand/thsukhothaiPack.ts｜行軍線不足：現有 4 條，補至 ≥6 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/thailand/thsukhothaiPack.ts --no-wiki --min-routes=6 && python3 scripts/check_route_landmarks.py
☐ src/countries/philippines/phmodernPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/philippines/phmodernPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/philippines/phrevolutionPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/philippines/phrevolutionPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/philippines/phspanishPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/philippines/phspanishPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/philippines/phwarPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/philippines/phwarPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/indonesia/iddutchPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/indonesia/iddutchPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/indonesia/idindependencePack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/indonesia/idindependencePack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/indonesia/idkingdomsPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/indonesia/idkingdomsPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/indonesia/idmodernPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/indonesia/idmodernPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/india/inancientPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/india/inancientPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/india/inbritishPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/india/inbritishPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/india/inmodernPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/india/inmodernPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
☐ src/countries/india/inmughalPack.ts｜行軍線不足：現有 1 條，補至 ≥3 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/india/inmughalPack.ts --no-wiki --min-routes=3 && python3 scripts/check_route_landmarks.py
