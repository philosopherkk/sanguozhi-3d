# 執行計畫（2026-12-16）— 行軍線（行軍線少於八條的國家包）

本檔由 `scripts/gen_work_orders.mjs` 產生，供排程代理 `march` 領單執行。

工作規則：
1. 路線 year 必須是該包既有事件的年份（country_check 的 wiring 檢查會核對）。
2. 陸路不得入海、海路須加註海線口徑；出處不具名者不收。
3. 做完即跑該行驗收（含 check_route_landmarks.py），exit 0 後把 `☐` 改 `☑` 並提交。

☐ src/countries/germany/dehrePack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/germany/dehrePack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/germany/demodernPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/germany/demodernPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/germany/deprussiaPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/germany/deprussiaPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/germany/deweimarPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/germany/deweimarPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/uk/ukempirePack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/uk/ukempirePack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/uk/ukmedievalPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/uk/ukmedievalPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/uk/ukmodernPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/uk/ukmodernPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/uk/uktudorPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/uk/uktudorPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/france/frbourbonPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/france/frbourbonPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/france/frmedievalPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/france/frmedievalPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/france/frmodernPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/france/frmodernPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/france/frrevolutionPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/france/frrevolutionPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/italy/itmodernPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/italy/itmodernPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/italy/itrenaissancePack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/italy/itrenaissancePack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/italy/itrisorgimentoPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/italy/itrisorgimentoPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/italy/itromePack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/italy/itromePack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/spain/esbourbonPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/spain/esbourbonPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/spain/esempirePack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/spain/esempirePack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/spain/esmodernPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/spain/esmodernPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
☐ src/countries/spain/esreconquistaPack.ts｜行軍線不足：現有 2 條，補至 ≥4 條代表路線（年份錨定該包既有事件年份；座標以 P(lon, lat) 撰寫；海路加註海線口徑；出處具名引用實存史料或戰史《》）｜驗收=node scripts/country_check.mjs src/countries/spain/esreconquistaPack.ts --no-wiki --min-routes=4 && python3 scripts/check_route_landmarks.py
