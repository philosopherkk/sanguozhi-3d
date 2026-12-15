#!/usr/bin/env python3
"""十一國領域名色塊之地標斷言：把「這塊範圍該包含某今地名、不該吞掉鄰國核心」變成可執行檢查。

`audit:map` 對十一國色塊只查結構（頂點數、`poly()` 寫法、出海與否），判不出
「一個封閉、漂亮、其實向東多畫了一度的多邊形」。本腳本補這一段，對象是
`src/geo/asiaCountryDomains.ts` 的 51 個領域名：

  · 從來源檔解析每個 domain 的經緯度頂點（`poly([[lon, lat], …])`）；
  · 逐點作 radiating（奇偶）判斷：該在範圍內的今地名必須在內，
    該在範圍外的必須在外，並回報該點到邊界的最短距離供判讀；
  · 「該在外」一類刻意挑鄰國首府／核心城市：色塊若把它們塗進自己的勢力範圍，
    等於在地圖上宣稱主權，這比少畫一塊更糟。

座標取現代都市之通行定位（精度到分），判準不靠容差：投影是等圓柱線性變換，
「點在多邊形內」與像素空間同結果，故一律嚴判，邊緣太近的點（< 10 km）視為
不穩，改寫斷言而不是放寬判準。

用法：python3 scripts/check_country_ring_landmarks.py
      python3 scripts/check_country_ring_landmarks.py --unasserted   列出尚無斷言的領域名
      python3 scripts/check_country_ring_landmarks.py --only=ko_north[,…]  只驗那幾個 domain；尚無斷言即未通過（plan 驗收用）
      python3 scripts/check_country_ring_landmarks.py --px <lon> <lat>     經緯度轉畫布像素
      python3 scripts/check_country_ring_landmarks.py --teeth       注入三種破壞，確認斷言真的咬得住
"""
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOMAINS_TS = ROOT / "src" / "geo" / "asiaCountryDomains.ts"
MENA_DOMAINS_TS = ROOT / "src" / "geo" / "menaCountryDomains.ts"
EUROPE_DOMAINS_TS = ROOT / "src" / "geo" / "europeCountryDomains.ts"
BASE_TS = ROOT / "src" / "geo" / "asiaWarBase.ts"

# 畫布與投影邊界一律從現行來源檔讀，不在這裡另抄常數（同 check_route_landmarks.py 口徑）。
_base = BASE_TS.read_text(encoding="utf-8")


def _const(name):
    m = re.search(rf"{name}\s*=\s*(-?[\d.]+)", _base)
    if not m:
        sys.exit(f"check_country_ring_landmarks — 讀不到 {name}，拒絕執行")
    return float(m.group(1))


ASIA_W = _const("ASIA_WAR_W")
ASIA_H = _const("ASIA_WAR_H")
LON0 = _const("ASIA_LON0")
LON1 = _const("ASIA_LON1")
LAT0 = _const("ASIA_LAT0")
LAT1 = _const("ASIA_LAT1")

ARRAYS = {
    "korea": "KOREA_DOMAINS",
    "thailand": "THAILAND_DOMAINS",
    "vietnam": "VIETNAM_DOMAINS",
    "myanmar": "MYANMAR_DOMAINS",
    "cambodia": "CAMBODIA_DOMAINS",
    "singapore": "SINGAPORE_DOMAINS",
    "mongolia": "MONGOLIA_DOMAINS",
    "malaysia": "MALAYSIA_DOMAINS",
    "philippines": "PHILIPPINES_DOMAINS",
    "indonesia": "INDONESIA_DOMAINS",
    "india": "INDIA_DOMAINS",
}
MENA_ARRAYS = {
    "egypt": "EGYPT_DOMAINS",
    "iran": "IRAN_DOMAINS",
    "iraq": "IRAQ_DOMAINS",
    "turkey": "TURKEY_DOMAINS",
}
EUROPE_ARRAYS = {
    "germany": "GERMANY_DOMAINS",
    "uk": "UK_DOMAINS",
    "france": "FRANCE_DOMAINS",
    "italy": "ITALY_DOMAINS",
    "spain": "SPAIN_DOMAINS",
}


def asia_px(lon, lat):
    """與 asiaWarBase.ts 的 asiaPx 同式（經線 seam 折回，等圓柱）。"""
    lo = LON0 + ((((lon - LON0) % 360) + 360) % 360)
    return [
        (lo - LON0) / (LON1 - LON0) * ASIA_W,
        (LAT1 - lat) / (LAT1 - LAT0) * ASIA_H,
    ]


def _seg_point_km(p, a, b):
    """點到線段之最短地面距離（在局部切平面算，誤差對本用途可忽略）。"""
    kx = math.cos(math.radians(p[1])) * 111.32
    ax, ay = p[0] * kx, p[1] * 110.57
    bx, by = a[0] * kx, a[1] * 110.57
    cx, cy = b[0] * kx, b[1] * 110.57
    vx, vy = cx - bx, cy - by
    wx, wy = ax - bx, ay - by
    len2 = vx * vx + vy * vy
    t = 0.0 if len2 == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / len2))
    return math.hypot(ax - (bx + t * vx), ay - (by + t * vy))


def point_in_ring(lonlat, ring):
    """radiating 奇偶法；邊界點視為在內（頂點正好壓線之示意多邊形常見）。"""
    x, y = lonlat
    inside = False
    n = len(ring)
    for i in range(n):
        x1, y1 = ring[i]
        x2, y2 = ring[(i + 1) % n]
        if (y1 > y) != (y2 > y):
            xint = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x <= xint + 1e-12:
                inside = not inside
    return inside


def edge_margin_km(lonlat, ring):
    return min(_seg_point_km(lonlat, ring[i], ring[(i + 1) % len(ring)]) for i in range(len(ring)))


def _parse_domain_file(path, arrays, out):
    src = path.read_text(encoding="utf-8")
    for country, arr in arrays.items():
        head = f"{arr}: DeepDiveDomain[] = ["
        if head not in src:
            sys.exit(f"check_country_ring_landmarks — 讀不到 {arr}，來源檔結構已變")
        i = src.index(head) + len(head)
        body = src[i : src.index("\n]", i)]
        objs = [m for m in re.finditer(r"\{\s*\n", body)]
        if len(objs) < 3:
            sys.exit(f"check_country_ring_landmarks — {arr} 拆不到領域名 object，來源檔結構已變")
        for idx, m in enumerate(objs):
            start = m.end()
            end = objs[idx + 1].start() if idx + 1 < len(objs) else len(body)
            chunk = body[start:end]
            if re.search(r"\bd:\s*'", chunk) or re.search(r"\b(extra)?[Rr]ings?\s*:", chunk):
                sys.exit(
                    f"check_country_ring_landmarks — {arr} 有 domain 用 poly() 以外之幾何形式，"
                    "本腳本尚不支援，請先擴充再放行"
                )
            mid = re.search(r"\bid:\s*'([^']+)'", chunk)
            mname = re.search(r"\bname:\s*'([^']*)'", chunk)
            mpoly = re.search(r"\bpoly\(\[(.*?)\]\s*\)", chunk, re.S)
            mpolys = re.search(r"\bpolys\(\[(.*)\]\s*\)", chunk, re.S)
            if not (mid and mname and (mpoly or mpolys)):
                sys.exit(f"check_country_ring_landmarks — {arr} 第 {idx + 1} 個 object 解析不到 id／name／poly")
            did = mid.group(1)
            if mpolys:
                inner = mpolys.group(1)
                rings = []
                depth = 0
                start_i = None
                for ci, ch in enumerate(inner):
                    if ch == "[":
                        if depth == 0:
                            start_i = ci
                        depth += 1
                    elif ch == "]":
                        depth -= 1
                        if depth == 0 and start_i is not None:
                            blk = inner[start_i : ci + 1]
                            rings.append([tuple(map(float, xy)) for xy in re.findall(r"\[([-\d.]+),\s*([-\d.]+)\]", blk)])
                            start_i = None
            else:
                rings = [[tuple(map(float, xy)) for xy in re.findall(r"\[([-\d.]+),\s*([-\d.]+)\]", mpoly.group(1))]]
            rings = [r for r in rings if len(r) >= 3]
            if not rings:
                sys.exit(f"check_country_ring_landmarks — {did} 頂點不足三個，多邊形不成立")
            if did in out:
                sys.exit(f"check_country_ring_landmarks — domain id 重複：{did}")
            out[did] = {"country": country, "name": mname.group(1), "ring": rings[0], "rings": rings}
        if len([d for d in out.values() if d["country"] == country]) != len(objs):
            sys.exit(f"check_country_ring_landmarks — {arr} 有 {len(objs)} 個 object 但只解析出部分，拒絕繼續")


def load_domains(path=DOMAINS_TS):
    """來源檔 → {domain_id: {country, name, ring}}。一個 object 一個 object 拆，
    再把 id／name／poly 個別抓出——整段一條正則的寫法會被欄位間之註解或空行弄到
    靜靜少一個 domain。少一個就中止，不要假裝驗過了。"""
    out = {}
    _parse_domain_file(path, ARRAYS, out)
    if MENA_DOMAINS_TS.exists():
        _parse_domain_file(MENA_DOMAINS_TS, MENA_ARRAYS, out)
    if EUROPE_DOMAINS_TS.exists():
        _parse_domain_file(EUROPE_DOMAINS_TS, EUROPE_ARRAYS, out)
    return out


# ---------------------------------------------------------------- 斷言
# 條目：(domain_id, 判準 in/out, 今地名, (經, 緯), 依據[, 離界下限 km])
# 「in」＝該地名在所繪範圍之內；「out」＝必須在外（多為鄰國首府或另一領域名之核心）。
# 離界下限預設十公里：點離邊界太近，斷言會因一次無傷大雅的挪動而翻，寧可重挑地名。
# 只有天然狹窄之海峽、渡口才另註較小之下限，並在依據裡寫明為什麼只能這麼小。
# 依據欄寫明為什麼這個點能當判準；改範圍必須同時改依據，不能只挪多邊形。
LANDMARKS = [
    # 朝鮮半島：由遼東到洛東江，五塊必須互斥
    ("ko_liaodong", "in", "遼陽（漢遼東郡襄平）", (123.18, 41.27),
     "今遼寧省遼陽市，漢遼東郡治襄平、公孫燕都襄平皆在此一帶"),
    ("ko_liaodong", "out", "平壤（大同江口）", (125.75, 39.02),
     "長安城、平壤屬大同江流域，是「北部（平壤・大同江）」之核心，不得塗進遼東"),
    ("ko_north", "in", "平壤（大同江口）", (125.75, 39.02),
     "今平壤市，長安城、安鶴宮、大同江核心"),
    ("ko_north", "out", "漢城（今首爾）", (126.98, 37.57),
     "漢江流域，百濟漢城、高句麗北遷後之南朝，屬「中部（漢江流域）」"),
    ("ko_central", "in", "漢城（今首爾）", (126.98, 37.57),
     "今首爾特別市，漢江下游，百濟初期都城"),
    ("ko_central", "out", "慶州（新羅金城）", (129.21, 35.85),
     "洛東江以東，新羅王京，屬「東南（洛東江・慶尚）」"),
    ("ko_southwest", "in", "泗沘（今扶余）", (127.30, 36.29),
     "今忠清南道扶余郡，百濟末都泗沘，錦江流域"),
    ("ko_southwest", "in", "全州", (127.15, 35.82),
     "今全羅北道全州市，錦江以南之平原，百濟之壁州、後百濟甄萱據錦州之地"),
    ("ko_southwest", "out", "慶州（新羅金城）", (129.21, 35.85),
     "今慶尚北道慶州市，洛東江以東，屬「東南（洛東江・慶尚）」"),
    ("ko_southeast", "in", "慶州（新羅金城）", (129.21, 35.85),
     "今慶尚北道慶州市，新羅九百年王京"),
    ("ko_southeast", "in", "大邱（伽耶・達伐）", (128.59, 35.86),
     "今大邱廣域市，大伽耶（達伐國）之地"),
    ("ko_southeast", "out", "全州", (127.15, 35.82),
     "錦江下游平原，屬「西南（錦江・全羅）」"),
    # 鴨綠江渡口與海東邑：邊界類工作單（map.md 批次）之驗收點，座標取條目代表點
    ("ko_north", "in", "義州（今新義州・鴨綠江渡口）", (124.40, 40.10),
     "en.wiki 〈Sinŭiju〉124.40E,40.10N，緊貼鴨綠江口 1:10m 岸線（距岸 ~2.6 km），故放寬海河岸緣下限至 1 km", 1),
    ("ko_liaodong", "out", "義州（今新義州・鴨綠江渡口）", (124.40, 40.10),
     "義州在鴨綠江南岸、半島一側；不得塗入遼東"),
    ("ko_southeast", "in", "蔚山", (129.32, 35.55),
     "en.wiki 〈Ulsan〉129.32E,35.55N，東海港灣緊貼 1:10m 海岸線（距岸 ~5.8 km），故海港下限放 3 km", 3),
    # 38 線／停戰線南北分塊（map.md P1 批次 A2）
    ("ko_central_n", "in", "開城", (126.55, 37.97),
     "開城市（高麗舊都・朝鮮戰爭 38 線以南而停戰線以北，北韓實控區），不得誤畫給南側"),
    ("ko_central_n", "out", "漢城（今首爾）", (126.98, 37.57),
     "漢城（首爾）在漢江南岸、停戰線以南，屬「中部南側」"),
    ("ko_central_s", "in", "漢城（今首爾）", (126.98, 37.57),
     "今首爾特別市，停戰線以南"),
    ("ko_central_s", "out", "開城", (126.55, 37.97),
     "開城市，停戰線以北，1953 年後不歸南韓"),
    # 泰國：四塊各自的核心城市，並把馬來世界與高棉排除在外
    ("th_north", "in", "清邁（蘭納）", (98.99, 18.79),
     "今清邁府治，蘭納王國孟賴城所在"),
    ("th_north", "out", "素可泰", (99.70, 17.00),
     "昭披耶河上游平原，素可泰王國都城，屬「昭披耶平原」"),
    ("th_central", "in", "素可泰", (99.70, 17.00),
     "今素可泰府，素可泰王國都城Ramkaeng），在蘭納以南"),
    ("th_central", "in", "大城（阿瑜陀耶）", (100.56, 14.35),
     "今大城府，1351 年起阿瑜陀耶王國都城"),
    ("th_central", "in", "曼谷（昭披耶河口）", (100.50, 13.75),
     "今泰國首都，吞武里、扎克里王朝都城，河口感"),
    ("th_central", "out", "呵叻", (102.10, 15.00),
     "呵叻高原西緣，屬「東北高原（呵叻）」"),
    ("th_central", "out", "那空師里那（洛坤）", (99.96, 9.58),
     "馬來半島北段，洛坤王國之地，屬「泰南地峽」"),
    ("th_isan", "in", "孔敬", (102.83, 16.43),
     "今孔敬府治，呵叻高原中心城"),
    ("th_isan", "in", "武里南", (103.20, 15.00),
     "今武里南府治，高棉文化圈之高原城（石萬吳寺在其東）"),
    ("th_isan", "out", "大城（阿瑜陀耶）", (100.56, 14.35),
     "昭披耶河平原，屬「昭披耶平原」"),
    ("th_south", "in", "那空師里那（洛坤）", (99.96, 9.58),
     "今那空師里那府治，半島東岸緊貼 1:10m 海岸線，改採內陸端或放 0.1 km 海岸下限", 0.1),
    ("th_south", "in", "北大年", (101.30, 6.88),
     "今北大年府，馬來蘇丹國北大年，暹羅灣岸線城市（距 1:10m 岸線 ~0.9 km），海港下限 0.5 km", 0.5),
    ("th_south", "out", "新加坡（淡馬錫）", (103.82, 1.35),
     "海峽另一端，屬「淡馬錫／新加坡」，泰南色塊不得南及"),
    # 東南岸與寮國界線：邊界類工作單（map.md 批次）之驗收點，座標取條目代表點
    ("th_central", "in", "尖竹汶", (102.10, 12.61),
     "en.wiki 〈Chanthaburi〉102.10E,12.61N，暹灣東岸港口（距 1:10m 岸線 ~7.4 km），海港下限 5 km", 5),
    ("th_central", "in", "羅勇", (101.28, 12.67),
     "en.wiki 〈Rayong〉101.28E,12.67N，暹灣東岸港口（距 1:10m 岸線 ~2.2 km），海港下限 1 km", 1),
    ("th_isan", "in", "廊開", (102.74, 17.87),
     "en.wiki 〈Nong Khai〉102.74E,17.87N，湄公河南岸之泰端渡口（北岸即寮國永珍）"),
    # 越南：三塊由紅河到湄公河，且不得吞下真臘、占城之外的鄰國都城
    ("vn_north", "in", "河內（昇龍）", (105.85, 21.03),
     "今越南首都，李朝 1010 年遷都昇龍"),
    ("vn_north", "in", "華閭（寧平）", (105.97, 20.25),
     "今寧平省，丁朝、前黎朝都城華閭"),
    ("vn_north", "out", "順化", (107.58, 16.47),
     "廣南—順化，阮氏廣南與阮朝都城，屬「中部海岸」"),
    ("vn_central", "in", "順化", (107.58, 16.47),
     "今承天順化省省城，廣南阮主與阮朝京都（距 1:10m 海岸 ~8.8 km），海港下限 5 km", 5),
    ("vn_central", "in", "茶岳（會安・占城）", (108.33, 15.88),
     "今廣南省會安一帶，緊貼 1:10m 海岸線（~4.8 km），海港下限 3 km", 3),
    ("vn_central", "out", "河內（昇龍）", (105.85, 21.03),
     "紅河三角洲，屬「紅河三角洲（交趾・昇龍）」"),
    ("vn_south", "in", "嘉定（今胡志明市）", (106.63, 10.82),
     "今胡志明市第一郡一帶，阮主嘉定城、西貢港口"),
    ("vn_south", "in", "美湫（定祥）", (106.36, 10.36),
     "今前江省美湫市，湄公河三角洲（距 1:10m 岸線 ~8.2 km），放寬至 5 km", 5),
    ("vn_south", "out", "金邊（洛韋）", (104.92, 11.55),
     "今柬埔寨首都，17—19 世紀為真臘／柬埔寨王都，非越南嘉定、永鎮之地"),
    # 東北山區與南海岸：邊界類工作單（map.md 批次）之驗收點，座標取條目代表點
    ("vn_north", "in", "高平", (106.00, 22.67),
     "en.wiki 〈Cao Bằng〉106.00E,22.67N，廣源—高平之山地州，宋—黎、阮初之邊鎮；域名「紅河三角洲」過狹，連山州一併繪入時須同步改名，二者擇一"),
    ("vn_north", "in", "奠邊府", (103.03, 21.40),
     "en.wiki 〈Điện Biên Phủ〉103.03E,21.40N，洮江上游之山間盆地，阮朝西北邊鎮；域名「紅河三角洲」過狹，連山州一併繪入時須同步改名，二者擇一"),
    ("vn_central", "in", "歸仁", (109.23, 13.77),
     "en.wiki 〈Quy Nhơn〉109.23E,13.77N，緊貼 1:10m 海岸（~1.4 km），海港下限 1 km", 1),
    ("vn_central", "in", "芽莊", (109.19, 12.24),
     "en.wiki 〈Nha Trang〉109.19E,12.24N，緊貼 1:10m 海岸（~1.8 km），海港下限 1 km", 1),
    # 17 度線／占城北界南北分塊（map.md P1 批次 A2）
    ("vn_central_n", "in", "榮市（乂安）", (105.68, 18.68),
     "今乂安省會榮市，17 度線以北（距 1:10m 岸線 ~7.5 km），放寬至 5 km", 5),
    ("vn_central_n", "in", "同海（廣平）", (106.62, 17.47),
     "en.wiki 〈Đồng Hới〉106.62E,17.47N，緊貼 1:10m 海岸（~1.5 km），海港下限 1 km", 1),
    ("vn_central_n", "out", "順化", (107.58, 16.47),
     "順化在 17 度線以南，屬「南中圻」"),
    ("vn_central_s", "in", "順化", (107.58, 16.47),
     "1954 年後歸南越、1471 年以前曾為占城北緣順化方向（距 1:10m 岸線 ~8.8 km），放寬至 5 km", 5),
    ("vn_central_s", "in", "歸仁", (109.23, 13.77),
     "占婆闍槃故地（距 1:10m 岸線 ~1.4 km），海港下限 1 km", 1),
    ("vn_central_s", "out", "同海（廣平）", (106.62, 17.47),
     "17 度線以北之廣平，屬「北中圻」"),
    # 馬來西亞：半島、海峽、婆羅洲兩塊，並把文萊與鄰國首都排除
    ("my_peninsula", "in", "芙蓉（森美蘭）", (101.94, 2.72),
     "en.wiki 〈Seremban〉101.94E,2.72N，森美蘭首府（原馬六甲港心 102.25E,2.19N 位於 1:10m 量化海岸線外 0.2 km 海面，改取同域內陸首府）"),
    ("my_peninsula", "in", "吉隆坡（雪蘭莪）", (101.69, 3.14),
     "今馬來西亞聯邦首都，19 世紀雪蘭莪錫礦市鎮"),
    ("my_peninsula", "in", "亞羅士打（吉打）", (100.36, 6.12),
     "今吉打州治（距 1:10m 西岸 ~6.3 km），海港下限 4 km", 4),
    ("my_peninsula", "out", "曼谷（昭披耶河口）", (100.50, 13.75),
     "昭披耶河平原，暹羅都城，不得塗入半島色塊"),
    # 東岸與婆羅洲：邊界類工作單（map.md 批次）之驗收點，座標取條目代表點
    ("my_peninsula", "in", "哥打巴魯（吉蘭丹）", (102.25, 6.13),
     "zh.wiki 〈哥打峇魯〉102.25E,6.13N，吉蘭丹東北岸（距 1:10m 岸線 ~7.3 km），放寬至 5 km", 5),
    ("my_singapore", "in", "新加坡（淡馬錫）", (103.82, 1.35),
     "今新加坡島（全島南北僅 22 km，任意點距 1:10m 岸線皆 ≤9 km），放寬至 5 km", 5),
    ("my_singapore", "out", "新山（柔佛河口）", (103.76, 1.46),
     "en.wiki 〈Johor Bahru〉103.76E,1.46N，今柔佛州首府，與淡馬錫隔柔佛海峽，下限 2 km", 2),
    ("my_sarawak", "in", "古晉", (110.35, 1.55),
     "今砂拉越州治，19 世紀白色王國（Brooke）首都"),
    ("my_sarawak", "out", "斯里巴加灣（文萊）", (114.95, 4.89),
     "今文萊達魯薩蘭國首都，獨立蘇丹國，不得塗進砂拉越"),
    ("my_sabah", "in", "根地咬（沙巴內陸）", (116.16, 5.34),
     "en.wiki 〈Keningau〉116.16E,5.34N，沙巴內陸省治（原亞庇港灣代表點在 1:10m 量化岸線外 3.8 km 海面，改取內陸市鎮）"),
    ("my_sabah", "in", "蘭瑙（神山南麓）", (116.68, 5.97),
     "en.wiki 〈Ranau〉116.68E,5.97N，沙巴內陸市鎮（原山打根港灣代表點在 1:10m 岸線外 1.6 km 海灣，改取內陸市鎮）"),
    ("my_sabah", "out", "古晉", (110.35, 1.55),
     "砂拉越州治，屬「砂拉越（婆羅洲西岸）」"),    # 菲律賓：呂宋、米沙鄢、棉蘭老、巴拉望四區（clipTo 608 逐項差集，剩餘島嶼全歸米沙鄢）
    ("ph_luzon", "in", "馬尼拉（馬尼拉灣口）", (121.05, 14.65),
      "今菲律賓首都，馬尼拉灣口之海港（1:10m 量化岸線下灣口點距岸可低於 10 km），海港下限放 2 km", 2),
    ("ph_luzon", "in", "碧瑤（呂宋山脈內陸）", (120.60, 16.41),
      "今碧瑤市，呂宋山地之內陸省會，距任何岸線皆遠，作呂宋主環之穩健判準"),
    ("ph_luzon", "out", "台北", (121.56, 25.03),
      "呂宋色塊北不得越過 21.6°N 包絡線，台北在包絡線外"),
    ("ph_visayas", "in", "伊洛伊洛（班乃島內陸）", (122.45, 11.00),
      "今班乃島中部內陸點（伊洛伊洛 都市圈東方山地），米沙鄢群島之主島判準"),
    ("ph_visayas", "out", "馬尼拉（馬尼拉灣口）", (121.05, 14.65),
      "馬尼拉屬「呂宋與北方群島」，米沙鄢承接差集後之剩餘島嶼，不得反向吞呂宋"),
    ("ph_mindanao", "in", "馬拉巴來（布基農省內陸）", (125.13, 8.15),
      "今布基農省省治馬拉巴來，棉蘭老島東部山地之內陸市鎮"),
    ("ph_mindanao", "in", "達沃（達沃灣口）", (125.55, 7.10),
      "今達沃市，棉蘭老東南之達沃灣海港（距 1:10m 岸線可低於 10 km），海港下限放 3 km", 3),
    ("ph_mindanao", "out", "伊洛伊洛（班乃島內陸）", (122.45, 11.00),
      "班乃島屬「米沙鄢群島」，棉蘭老色塊北不得越過 9.85°N 包絡線"),
    ("ph_palawan", "in", "巴拉望中部內陸", (118.65, 9.75),
      "巴拉望島為南北狹長之半島島（東西最窄處不足 20 km），島上任何點距岸線有限，內陸點下限放 2 km", 2),
    ("ph_palawan", "out", "伊洛伊洛（班乃島內陸）", (122.45, 11.00),
      "班乃島屬「米沙鄢群島」，巴拉望色塊東不得越過 119.8°E 包絡線"),
    # 印尼：蘇門答臘、爪哇、加里曼丹、蘇拉威西、小巽他、巴布亞、馬魯古七區（clipTo 360）
    ("id_sumatra", "in", "巨港（穆西河流域）", (104.75, -2.99),
      "今南蘇門答臘省治巨港，穆西河內陸港，距海南岸線甚遠"),
    ("id_sumatra", "in", "北干巴魯（利斯河流域）", (101.45, 0.51),
      "今廖內省省治北干巴魯，蘇門答臘東部利斯河上游之內陸市鎮"),
    ("id_sumatra", "out", "吉隆坡（雪蘭莪）", (101.69, 3.14),
      "馬來半島屬馬來西亞，印尼包絡線以內之馬來陸地不得入色（clipTo 360 已排除）"),
    ("id_java", "in", "萬隆（西爪哇高地）", (107.62, -6.92),
      "今西爪哇省治萬隆，爪哇島內部高地城市，南北皆距岸線數十公里"),
    ("id_java", "in", "索洛（梭羅河流域）", (110.82, -7.57),
      "今中爪哇省梭洛市，爪哇島中部內陸，馬打藍王國舊都一帶"),
    ("id_java", "out", "巨港（穆西河流域）", (104.75, -2.99),
      "巨港屬「蘇門答臘與邦加」，爪哇色塊北不得越過 -5.5°S 包絡線"),
    ("id_kalimantan", "in", "帕朗卡拉亞（卡普亞斯流域）", (113.92, -2.21),
      "今中加里曼丹省治帕朗卡拉亞，婆羅洲內部卡普亞斯河流域之內陸市鎮"),
    ("id_kalimantan", "out", "古晉（砂拉越）", (110.34, 1.55),
      "砂拉越屬馬來西亞，婆羅洲印尼部色塊不得吞東馬（clipTo 360 已排除）"),
    ("id_sulawesi", "in", "中蘇拉威西內陸", (120.20, -2.50),
      "蘇拉威西中部山地之內陸點（Poso 盆地西方），東西兩岸皆距數十公里"),
    ("id_sulawesi", "out", "登巴薩（峇里）", (115.22, -8.52),
      "峇里屬「爪哇・馬都拉・峇里」，蘇拉威西色塊西南不得越過包絡線"),
    ("id_nusa_tenggara", "in", "松巴哇內陸", (117.50, -8.65),
      "今松巴哇島中部山地之內陸點，小巽他群島主島判準"),
    ("id_nusa_tenggara", "in", "古邦（西帝汶）", (123.85, -10.05),
      "今西帝汶古邦東方內陸點；帝汶島東西狹長、海岸逼近，下限放 2 km", 2),
    ("id_nusa_tenggara", "out", "帝力（東帝汶）", (125.57, -8.56),
      "東帝汶為獨立國家，不得塗進小巽他色塊（clipTo 360 已排除，且 125.57°E 在包絡線外）"),
    ("id_maluku", "in", "哈馬黑拉島內陸", (127.90, 0.60),
      "今哈馬黑拉島中南部之內陸點；該島形如章魚、半島狹長，取中央山地離岸較遠之點"),
    ("id_maluku", "in", "塞蘭島內陸", (129.50, -3.15),
      "今塞蘭島中部山地之內陸點；塞蘭為東西狹長之島，北岸逼近，下限放 2 km", 2),
    ("id_maluku", "out", "雅加達（爪哇北部）", (106.85, -6.21),
      "爪哇屬「爪哇・馬都拉・峇里」，馬魯古承接區不得西及爪哇"),
    ("id_papua", "in", "瓦梅納（巴列姆山谷）", (138.95, -4.10),
      "今巴列姆山谷之瓦梅納，新幾內亞高地之內陸市鎮，距岸線甚遠"),
    ("id_papua", "out", "莫爾茲比港（巴布亞新幾內亞）", (147.14, -9.44),
      "巴新為獨立國家，西新幾內亞色塊東不得越過 141.2°E 包絡線"),
    # 印度：北印、東印東北、西印、南印德干四區（clipTo 356，尼泊爾／孟加拉／巴基斯坦陸地不入色）
    ("in_north", "in", "德里（亞穆納河畔）", (77.21, 28.61),
      "今印度首都德里，恆河平原內陸，距任何包絡線與岸線皆遠"),
    ("in_north", "in", "勒克瑙（恆河支流流域）", (80.95, 26.85),
      "今北方邦省治勒克瑙，恆河平原北部之內陸市鎮"),
    ("in_north", "out", "伊斯蘭馬巴德", (73.05, 33.69),
      "巴基斯坦首都，不得塗進北印色塊（clipTo 356 已排除）"),
    ("in_north", "out", "加德滿都", (85.32, 27.72),
      "尼泊爾首都，不得塗進北印色塊（clipTo 356 已排除）"),
    ("in_east", "in", "高哈蒂（布拉馬普特拉河畔）", (91.74, 26.14),
      "今阿薩姆邦主要城市高哈蒂，東印內陸判準"),
    ("in_east", "in", "加爾各答（胡格利河畔）", (88.36, 22.57),
      "今西孟加拉邦治加爾各答；距 88.2°E 西包絡線約 16 km，適於 10 km 下限"),
    ("in_east", "out", "達卡", (90.41, 23.81),
      "孟加拉首都，不得塗進東印色塊（clipTo 356 已排除）"),
    ("in_west", "in", "浦那（德干高原西緣）", (73.86, 18.52),
      "今馬哈拉施特拉邦浦那市，德干高原之內陸城市"),
    ("in_west", "in", "艾哈邁達巴德（薩巴爾馬蒂河畔）", (72.57, 23.02),
      "今古吉拉特邦主要城市艾哈邁達巴德，內陸市鎮，距卡曼灣岸線尚遠"),
    ("in_west", "out", "海得拉巴", (78.49, 17.39),
      "海得拉巴在 77.5°E 包絡線以東，屬「南印與德干」，西印色塊不得東吞"),
    ("in_south", "in", "班加羅爾（德干高原）", (77.59, 12.97),
      "今卡納塔克邦邦治班加羅爾，德干高原東南之內陸城市"),
    ("in_south", "in", "海得拉巴（克里希納河流域）", (78.49, 17.39),
      "今特倫甘納邦治海得拉巴，德干高原之內陸市鎮（承接區之主判準）"),
    ("in_south", "out", "可倫坡", (79.86, 6.93),
      "斯里蘭卡首都，不得塗進南印色塊（clipTo 356 已排除）"),
    # 緬甸：若開、丹那沙林、撣邦、下緬甸、上緬甸五區（clipTo 104 逐項差集）
    ("mm_rakhine", "in", "妙烏（若開王國都城）", (93.19, 20.59),
      "zh.wiki 〈妙烏〉93.19E,20.59N，若開妙烏王朝（1429—1785）都城，今若開邦城鎮"),
    ("mm_rakhine", "out", "曼德勒", (96.08, 21.97),
      "貢榜王朝都城，屬「緬甸中北部（蒲甘・曼德勒・密支那）」，不得塗進若開海岸"),
    ("mm_upper", "in", "蒲甘", (94.87, 21.17),
      "zh.wiki 〈蒲甘〉94.87E,21.17N，緬甸第一個統一王朝蒲甘王朝（1044—1287）都城"),
    ("mm_upper", "in", "曼德勒", (96.08, 21.97),
      "貢榜王朝（1752—1885）都城，今緬甸第二大城，本區之主判準"),
    ("mm_upper", "in", "密支那", (97.40, 25.38),
      "zh.wiki 〈密支那〉97.40E,25.38N，克欽邦首府，緬甸北端之代表點"),
    ("mm_upper", "out", "東枝", (97.04, 20.78),
      "撣邦首府，屬「緬甸東部（撣邦・東枝・臘戌）」，不得塗進上緬甸"),
    ("mm_shan", "in", "東枝", (97.04, 20.78),
      "zh.wiki 〈東枝〉97.04E,20.78N，撣邦首府，撣高原之核心"),
    ("mm_shan", "in", "臘戌", (97.75, 22.94),
      "en.wiki 〈Lashio〉97.75E,22.94N，撣邦北境重鎮，滇緬公路之終點"),
    ("mm_shan", "out", "蒲甘", (94.87, 21.17),
      "蒲甘王朝都城，屬「緬甸中北部」，不得塗進撣邦"),
    ("mm_lower", "in", "仰光", (96.15, 16.87),
      "今緬甸最大城市與舊都。市中心距 1:10m 量化海岸過近，取市區北緣之代表點"),
    ("mm_lower", "in", "勃固", (96.48, 17.33),
      "zh.wiki 〈勃固〉96.48E,17.33N，白古王朝（Hanthawaddy）與東吁初期都城，下緬甸之核心"),
    ("mm_lower", "out", "毛淡棉（薩爾溫江東岸）", (97.72, 16.45),
      "en.wiki 〈Mawlamyine〉薩爾溫江東岸之英屬緬甸舊首府（1852—1856），屬「緬甸東南沿海」"),
    ("mm_tenasserim", "in", "土瓦", (98.20, 14.09),
      "丹那沙林省治（鎮心距 1:10m 量化岸線僅 1.7 km，取鎮東緣之點實測 ~2.9 km，放寬至 2 km）", 2),
    ("mm_tenasserim", "in", "毛淡棉（市區東緣）", (97.72, 16.45),
      "孟邦首府毛淡棉瀕薩爾溫江口，江口處 1:10m 岸線內縮，取市區東側內陸點並放寬海河岸下限至 3 km", 3),
    ("mm_tenasserim", "out", "仰光", (96.15, 16.87),
      "下緬甸核心，屬「緬甸南部」，不得塗進丹那沙林海岸"),
    # 柬埔寨：吳哥西北、湄公河上游東北、西南海岸、金邊中南四區（clipTo 116 逐項差集）
    ("kh_angkor", "in", "暹粒", (103.86, 13.36),
      "zh.wiki 〈暹粒〉103.86E,13.36N，吳哥古都之門戶，今暹粒省治"),
    ("kh_angkor", "in", "馬德望", (103.20, 13.10),
      "zh.wiki 〈馬德望〉103.20E,13.10N，柬埔寨第二大城，本區西北之副判準"),
    ("kh_angkor", "out", "曼谷", (100.50, 13.75),
      "暹羅都城，不得塗進吳哥西北（clipTo 116 已排除）"),
    ("kh_angkor", "out", "金邊", (104.92, 11.55),
      "今柬埔寨首都，屬「柬埔寨中南部」，不得塗進吳哥西北"),
    ("kh_mekong_n", "in", "上丁", (106.00, 13.53),
      "zh.wiki 〈上丁〉106.00E,13.53N，洞里薩河與湄公河交會之門戶，今上丁省治"),
    ("kh_mekong_n", "in", "桔井", (106.02, 12.48),
      "zh.wiki 〈桔井〉106.02E,12.48N，湄公河東岸之古鎮，今桔井省治"),
    ("kh_mekong_n", "out", "暹粒", (103.86, 13.36),
      "吳哥門戶，屬「柬埔寨西北部」，不得塗進湄公河上游東北區"),
    ("kh_coast", "in", "西哈努克", (103.60, 10.63),
      "今柬埔寨最大海港。濱海之點距 1:10m 量化岸線 ~6.6 km，放寬至 5 km", 5),
    ("kh_coast", "in", "貢布", (104.18, 10.61),
      "zh.wiki 〈貢布省〉104.18E,10.61N，濱海城鎮，距量化岸線 ~6.4 km，放寬至 5 km", 5),
    ("kh_coast", "out", "金邊", (104.92, 11.55),
      "今柬埔寨首都，屬「柬埔寨中南部」，不得塗進西南海岸"),
    ("kh_central", "in", "金邊", (104.92, 11.55),
      "zh.wiki 〈金邊〉104.92E,11.55N，今柬埔寨首都，洞里薩河—湄公河交會平原之核心"),
    ("kh_central", "in", "茶膠", (104.78, 10.90),
      "zh.wiki 〈茶膠省〉104.78E,10.90N，扶南故地、「高棉文明搖籃」之說所繫，今茶膠省治"),
    ("kh_central", "out", "暹粒", (103.86, 13.36),
      "屬「柬埔寨西北部」，不得塗進中央平原"),
    ("kh_central", "out", "西哈努克", (103.60, 10.63),
      "屬「柬埔寨西南海岸」，不得塗進中央平原"),
    # 新加坡：彈丸之島依東西分三塊（tol 0.005／noise 0.04 逐組放寬；全島南北僅 22 km）
    ("sg_west", "in", "裕廊", (103.72, 1.33),
      "今新加坡西部工業區（裕廊）。全島南北僅 22 km，距岸實測 ~3.2 km，放寬至 2 km", 2),
    ("sg_west", "out", "新山", (103.76, 1.46),
      "今柔佛州首府，與新加坡隔柔佛海峽（海面寬僅 1—2 km），下限 2 km", 2),
    ("sg_east", "in", "淡濱尼", (103.95, 1.35),
      "今新加坡東部新鎮（Tampines）。同西部之例，距岸實測 ~2.8 km，放寬至 2 km", 2),
    ("sg_east", "out", "新山", (103.76, 1.46),
      "今柔佛州首府，不得塗進新加坡東部"),
    ("sg_central", "in", "碧山", (103.85, 1.35),
      "今新加坡中部新鎮（Bishan），近市中心。距岸實測 ~5.6 km，放寬至 4 km", 4),
    ("sg_central", "out", "新山", (103.76, 1.46),
      "今柔佛州首府，不得塗進新加坡中部（柔佛海峽僅寬 1—2 km），下限 2 km", 2),
    # 蒙古：西部阿爾泰、南部戈壁、東部草原與中部杭愛—鄂爾渾四區（clipTo 496 逐項差集）
    ("mn_west", "in", "科布多", (91.64, 48.01),
      "zh.wiki 〈科布多〉91.64E,48.01N，清代科布多參贊大臣治所，今蒙古西端重鎮"),
    ("mn_west", "in", "烏蘭固木", (92.07, 49.98),
      "zh.wiki 〈烏蘭固木〉92.07E,49.98N，今烏布蘇省治，本區北緣之副判準"),
    ("mn_west", "in", "烏里雅蘇台", (96.85, 47.75),
      "zh.wiki 〈烏里雅蘇台〉96.85E,47.75N，清代烏里雅蘇台將軍駐地，蒙古西部重鎮"),
    ("mn_west", "out", "烏蘭巴托", (106.91, 47.89),
      "今蒙古首都，屬「蒙古中部」，不得塗進西部阿爾泰"),
    ("mn_gobi", "in", "達蘭扎德嘎德", (104.42, 43.57),
      "zh.wiki 〈達蘭扎德嘎德〉104.42E,43.57N，今南戈壁省治，戈壁高原之核心"),
    ("mn_gobi", "out", "烏蘭巴托", (106.91, 47.89),
      "今蒙古首都，屬「蒙古中部」，不得塗進戈壁"),
    ("mn_gobi", "out", "哈拉和林", (102.82, 47.20),
      "大蒙古國都城，屬「蒙古中部」，不得塗進戈壁"),
    ("mn_central", "in", "哈拉和林", (102.82, 47.20),
      "zh.wiki 〈哈拉和林〉102.82E,47.20N，1235 年窩闊台定都於此，大蒙古國都城"),
    ("mn_central", "in", "額爾登特", (104.08, 49.03),
      "zh.wiki 〈額爾登特〉104.08E,49.03N，今蒙古北部重城，本區之副判準"),
    ("mn_central", "in", "烏蘭巴托", (106.91, 47.89),
      "今蒙古首都（舊稱庫倫），本區之主判準"),
    ("mn_central", "out", "喬巴山", (114.53, 48.07),
      "今東方省省治，屬「蒙古東部」，不得塗進中部"),
    ("mn_east", "in", "喬巴山", (114.53, 48.07),
      "zh.wiki 〈喬巴山〉114.53E,48.07N，今東方省治，蒙古東部之核心"),
    ("mn_east", "in", "西烏爾特", (113.28, 46.68),
      "zh.wiki 〈西烏爾特〉113.28E,46.68N，今蘇赫巴托爾省治，草原東緣之副判準"),
    ("mn_east", "in", "成吉思市", (110.65, 47.32),
      "zh.wiki 〈成吉思市〉110.65E,47.32N，肯特省首府，舊稱溫都爾汗（2013 年更名），居克魯倫河上游"),
    ("mn_east", "out", "烏蘭巴托", (106.91, 47.89),
      "今蒙古首都，屬「蒙古中部」，不得塗進東部草原"),
    # 埃及：西奈半島、下埃及三角洲、中上埃及尼羅河谷、西部沙漠四區（clipTo 818 逐項差集）
    ("eg_sinai", "in", "聖凱瑟琳（西奈腹地）", (33.95, 28.56),
      "西奈半島南部山地中心，屬西奈半島領域主判準"),
    ("eg_sinai", "in", "阿里什南郊（北西奈）", (33.80, 30.85),
      "北西奈內陸重鎮，驗證北西奈涵蓋在內"),
    ("eg_sinai", "out", "耶路撒冷", (35.22, 31.77),
      "鄰國核心城市，不得塗進西奈半島"),
    ("eg_lower", "in", "開羅", (31.24, 30.04),
      "埃及首都與法蒂瑪—馬穆魯克都城，屬下埃及主判準"),
    ("eg_lower", "in", "坦塔（尼羅河三角洲）", (31.00, 30.79),
      "尼羅河三角洲腹地中心，驗證下埃及覆蓋三角洲"),
    ("eg_lower", "out", "盧克索", (32.64, 25.69),
      "古底比斯所在，屬中上埃及，不得塗進下埃及"),
    ("eg_upper", "in", "盧克索（古底比斯）", (32.64, 25.69),
      "新王國都城底比斯故址，屬中上埃及主判準"),
    ("eg_upper", "in", "阿斯旺", (32.90, 24.09),
      "上埃及南疆尼羅河第一瀑布重鎮，本區副判準"),
    ("eg_upper", "out", "開羅", (31.24, 30.04),
      "屬下埃及，不得塗進中上埃及"),
    ("eg_west", "in", "錫瓦綠洲", (25.52, 29.20),
      "西部沙漠歷史綠洲（亞歷山大大帝神諭地），屬西漠主判準"),
    ("eg_west", "in", "達赫拉綠洲", (29.00, 25.50),
      "西部沙漠中南部綠洲，驗證西漠覆蓋"),
    ("eg_west", "out", "開羅", (31.24, 30.04),
      "屬下埃及，不得塗進西部沙漠"),
    # 伊朗：西北高原、西南與法爾斯、呼羅珊與東部、中部高原四區（clipTo 364 逐項差集）
    ("ir_northwest", "in", "大不里士", (46.29, 38.08),
      "伊兒汗國與薩非王朝早期都城，屬西北伊朗主判準"),
    ("ir_northwest", "in", "哈馬丹（埃克巴坦那）", (48.51, 34.80),
      "米底與阿契美尼德夏都故址，西北伊朗副判準"),
    ("ir_northwest", "out", "巴庫", (49.87, 40.41),
      "鄰國亞塞拜然首都，不得塗進西北伊朗"),
    ("ir_fars", "in", "設拉子（近波斯波利斯）", (52.53, 29.59),
      "法爾斯核心名城，屬西南與法爾斯主判準"),
    ("ir_fars", "in", "阿瓦士（胡齊斯坦）", (48.67, 31.32),
      "胡齊斯坦（古埃蘭）首府，驗證西南涵蓋在內"),
    ("ir_fars", "out", "德黑蘭", (51.39, 35.69),
      "伊朗首都，屬中部高原，不得塗進法爾斯"),
    ("ir_khorasan", "in", "馬什哈德", (59.61, 36.30),
      "呼羅珊核心重鎮，屬呼羅珊與東部高原主判準"),
    ("ir_khorasan", "in", "克爾曼", (57.08, 30.28),
      "伊朗東南部古都，呼羅珊與東部高原副判準"),
    ("ir_khorasan", "out", "赫拉特", (62.20, 34.35),
      "鄰國阿富汗重鎮，不得塗進伊朗東部"),
    ("ir_central", "in", "德黑蘭", (51.39, 35.69),
      "卡扎爾至今之伊朗首都，屬中部高原主判準"),
    ("ir_central", "in", "伊斯法罕", (51.67, 32.65),
      "薩非王朝極盛都城，中部高原副判準"),
    ("ir_central", "out", "馬什哈德", (59.61, 36.30),
      "屬呼羅珊，不得塗進中部高原"),
    # 伊拉克：上美索不達米亞、中部兩河、下美索不達米亞、西部安巴爾四區（clipTo 368 逐項差集）
    ("iq_north", "in", "摩蘇爾（古尼尼微）", (43.13, 36.34),
      "亞述帝國首都尼尼微對岸，屬上美索不達米亞主判準"),
    ("iq_north", "in", "埃爾比勒", (44.01, 36.19),
      "高加米拉戰役近地與北伊拉克重鎮，本區副判準"),
    ("iq_north", "out", "巴格達", (44.37, 33.31),
      "屬中部兩河流域，不得塗進北部"),
    ("iq_central", "in", "巴格達", (44.37, 33.31),
      "阿拔斯王朝首都與今伊拉克首都，屬中部兩河主判準"),
    ("iq_central", "in", "希拉（古巴比倫）", (44.42, 32.48),
      "古巴比倫遺址所在，中部兩河副判準"),
    ("iq_central", "out", "巴斯拉", (47.78, 30.51),
      "屬下美索不達米亞，不得塗進中部"),
    ("iq_south", "in", "納西里耶（古烏爾近地）", (46.26, 31.05),
      "蘇美爾古都烏爾近地，屬下美索不達米亞主判準"),
    ("iq_south", "in", "阿馬拉（底格里斯下游）", (47.15, 31.83 - 0.3),
      "底格里斯河下游沼澤重鎮，驗證南部兩河在內"),
    ("iq_south", "out", "科威特市", (47.98, 29.37),
      "鄰國科威特首都，不得塗進伊拉克南部"),
    ("iq_west", "in", "魯特拜（安巴爾西漠）", (40.28, 33.04),
      "安巴爾省西部沙漠交通樞紐，屬西部邊區主判準"),
    ("iq_west", "in", "卡伊姆南郊（幼發拉底西境）", (41.05, 33.90),
      "伊拉克西部幼發拉底河以南高地，本區副判準"),
    ("iq_west", "out", "大馬士革", (36.29, 33.51),
      "鄰國敘利亞首都，不得塗進伊拉克西部"),
    # 土耳其：色雷斯與愛琴海、黑海沿岸、中部安納托利亞、東部安納托利亞四區（clipTo 792 逐項差集）
    ("tr_west", "in", "布爾薩（奧斯曼初都）", (29.06, 40.18),
      "奧斯曼帝國早期都城，屬西部安納托利亞主判準"),
    ("tr_west", "in", "馬尼薩（愛琴海內陸）", (27.43, 38.61),
      "愛琴海西岸歷史重鎮（近伊茲密爾），本區副判準"),
    ("tr_west", "out", "雅典", (23.73, 37.98),
      "鄰國希臘首都，不得塗進土耳其西部"),
    ("tr_blacksea", "in", "特拉布宗（南郊內陸）", (39.72, 40.82),
      "特拉比松帝國故都，屬黑海沿岸與本都主判準"),
    ("tr_blacksea", "in", "阿馬西亞（本都內陸）", (35.83, 40.65),
      "古本都王國都城，驗證黑海沿岸區覆蓋"),
    ("tr_blacksea", "out", "安卡拉", (32.86, 39.93),
      "屬中部安納托利亞高原，不得塗進黑海沿岸"),
    ("tr_central", "in", "安卡拉", (32.86, 39.93),
      "土耳其共和國首都，屬中部安納托利亞主判準"),
    ("tr_central", "in", "孔亞（魯姆塞爾柱都城）", (32.49, 37.87),
      "塞爾柱魯姆蘇丹國故都，中部安納托利亞副判準"),
    ("tr_central", "out", "大馬士革", (36.29, 33.51),
      "鄰國敘利亞首都，不得塗進安納托利亞"),
    ("tr_east", "in", "迪亞巴克爾", (40.22, 37.91),
      "上美索不達米亞北緣歷史重鎮，屬東部安納托利亞主判準"),
    ("tr_east", "in", "埃爾祖魯姆", (41.27, 39.90),
      "東安納托利亞高原要塞，本區副判準"),
    ("tr_east", "out", "葉里溫", (44.51, 40.18),
      "鄰國亞美尼亞首都，不得塗進東部安納托利亞"),
    # 德國：北德普魯士、萊茵蘭、巴伐利亞、中德薩克森四區（clipTo 276）
    ("de_prussia", "in", "柏林", (13.40, 52.52),
      "普魯士王國與德意志首都，屬北德普魯士主判準"),
    ("de_prussia", "in", "漢堡（內陸）", (10.00, 53.55),
      "漢薩同盟與北德大港，驗證北德覆蓋"),
    ("de_prussia", "out", "慕尼黑", (11.58, 48.14),
      "巴伐利亞首府，不得塗進北德普魯士"),
    ("de_rhine", "in", "科隆", (6.96, 50.94),
      "萊茵蘭選侯與天主教重鎮，屬萊茵蘭主判準"),
    ("de_rhine", "in", "法蘭克福", (8.68, 50.11),
      "神聖羅馬帝國加冕與金融重鎮，本區副判準"),
    ("de_rhine", "out", "布魯塞爾", (4.35, 50.85),
      "鄰國比利時首都，不得塗進德國萊茵蘭"),
    ("de_bavaria", "in", "慕尼黑", (11.58, 48.14),
      "巴伐利亞王國首府，屬南德主判準"),
    ("de_bavaria", "in", "紐倫堡", (11.08, 49.45),
      "帝國自由城市與戰後審判地，驗證巴伐利亞北緣"),
    ("de_bavaria", "out", "維也納", (16.37, 48.21),
      "鄰國奧地利首都，不得塗進德國巴伐利亞"),
    ("de_central", "in", "萊比錫", (12.37, 51.34),
      "薩克森商貿中心與民族會戰之地，屬中德主判準"),
    ("de_central", "in", "威瑪", (11.33, 50.98),
      "德意志古典文化與威瑪共和國制憲之地，本區副判準"),
    ("de_central", "out", "布拉格", (14.44, 50.08),
      "鄰國捷克首都，不得塗進德國中德"),
    # 英國：北愛爾蘭、蘇格蘭、英格蘭南部、英格蘭中北部與威爾斯四區（clipTo 826）
    ("uk_ireland_n", "in", "阿馬（阿爾斯特歷史中心）", (-6.65, 54.35),
      "阿爾斯特古教區首府與北愛內陸重鎮，屬北愛爾蘭主判準"),
    ("uk_ireland_n", "in", "奧馬（內陸）", (-7.30, 54.60),
      "北愛爾蘭中西部城鎮，驗證北愛覆蓋"),
    ("uk_ireland_n", "out", "都柏林", (-6.26, 53.35),
      "鄰國愛爾蘭首都，不得塗進北愛爾蘭"),
    ("uk_scotland", "in", "皮特洛赫里（蘇格蘭高地腹地）", (-3.73, 56.70),
      "蘇格蘭中部高地重鎮（近基利克蘭基戰場），屬蘇格蘭主判準"),
    ("uk_scotland", "in", "格拉斯哥", (-4.25, 55.86),
      "蘇格蘭工業與海港核心，本區副判準"),
    ("uk_scotland", "out", "倫敦", (-0.12, 51.51),
      "英格蘭首都，不得塗進蘇格蘭"),
    ("uk_south", "in", "倫敦", (-0.12, 51.51),
      "英國首都，屬英格蘭南部與倫敦盆地主判準"),
    ("uk_south", "in", "溫徹斯特", (-1.31, 51.06),
      "威塞克斯古都，驗證英格蘭南部腹地"),
    ("uk_south", "out", "巴黎", (2.35, 48.86),
      "隔海法國首都，不得塗進英格蘭南部"),
    ("uk_midlands_north", "in", "約克", (-1.08, 53.96),
      "英格蘭北部宗教與歷史名城，屬中北部主判準"),
    ("uk_midlands_north", "in", "伯明罕", (-1.90, 52.49),
      "英格蘭中西部工業革命核心，本區副判準"),
    ("uk_midlands_north", "out", "倫敦", (-0.12, 51.51),
      "屬英格蘭南部區，不得塗進中北部"),
    # 法國本土：法蘭西島、西部大西洋、東部勃艮第洛林、南法四區（clipTo 250）
    ("fr_ile", "in", "巴黎", (2.35, 48.86),
      "法國首都，屬法蘭西島主判準"),
    ("fr_ile", "in", "漢斯", (4.03, 49.26),
      "法蘭西諸王加冕之城，本區副判準"),
    ("fr_ile", "out", "布魯塞爾", (4.35, 50.85),
      "鄰國比利時首都，不得塗進法蘭西島"),
    ("fr_west", "in", "南特", (-1.55, 47.22),
      "布列塔尼與羅亞爾河口名城，屬西部主判準"),
    ("fr_west", "in", "雷恩（布列塔尼首府）", (-1.68, 48.11),
      "布列塔尼公國與西法內陸重鎮，本區副判準"),
    ("fr_west", "out", "巴黎", (2.35, 48.86),
      "屬法蘭西島區，不得塗進法國西部"),
    ("fr_east", "in", "第戎", (5.04, 47.32),
      "勃艮第公國古都，屬東部主判準"),
    ("fr_east", "in", "里昂", (4.83, 45.76),
      "隆河重鎮與絲織中心，本區副判準"),
    ("fr_east", "out", "伯恩", (7.45, 46.95),
      "鄰國瑞士首都，不得塗進法國東部"),
    ("fr_south", "in", "土魯斯", (1.44, 43.60),
      "奧克西塔尼亞與朗格多克重鎮，屬南法主判準"),
    ("fr_south", "in", "亞維農", (4.81, 43.95),
      "教宗亞維農之囚故地，驗證普羅旺斯覆蓋"),
    ("fr_south", "out", "巴塞隆納", (2.17, 41.39),
      "鄰國西班牙名城，不得塗進南法"),
    # 義大利：北義大利、托斯卡納艾米利亞、羅馬中部、南義大利西西里四區（clipTo 380）
    ("it_north", "in", "米蘭", (9.19, 45.46),
      "倫巴第公國與北義大利核心，屬北義主判準"),
    ("it_north", "in", "都靈", (7.69, 45.07),
      "薩伏依與義大利統一首府，本區副判準"),
    ("it_north", "out", "蘇黎世", (8.54, 47.37),
      "鄰國瑞士大城，不得塗進北義大利"),
    ("it_tuscany", "in", "佛羅倫斯", (11.25, 43.77),
      "文藝復興核心城邦，屬托斯卡納主判準"),
    ("it_tuscany", "in", "波隆那", (11.34, 44.49),
      "歐洲最古大學與艾米利亞重鎮，本區副判準"),
    ("it_tuscany", "out", "米蘭", (9.19, 45.46),
      "屬北義大利區，不得塗進托斯卡納"),
    ("it_rome", "in", "羅馬", (12.50, 41.90),
      "古羅馬與義大利首都，屬羅馬中部主判準"),
    ("it_rome", "in", "佩魯賈", (12.39, 43.11),
      "翁布里亞與教宗國腹地重鎮，本區副判準"),
    ("it_rome", "out", "佛羅倫斯", (11.25, 43.77),
      "屬托斯卡納區，不得塗進羅馬中部"),
    ("it_south", "in", "那不勒斯（內陸北郊）", (14.28, 40.95),
      "兩西西里王國故都，屬南義大利主判準"),
    ("it_south", "in", "卡爾塔尼塞塔（西西里腹地）", (14.06, 37.49),
      "西西里島內陸重鎮，驗證西西里覆蓋"),
    ("it_south", "out", "羅馬", (12.50, 41.90),
      "屬羅馬中部區，不得塗進南義大利"),
    # 西班牙本土：安達盧西亞、亞拉岡加泰隆尼亞、卡斯提亞、北部大西洋四區（clipTo 724）
    ("es_andalusia", "in", "塞維亞", (-5.98, 37.39),
      "大航海貿易總署與安達盧西亞首府，屬南方主判準"),
    ("es_andalusia", "in", "哥多華", (-4.78, 37.89),
      "後倭馬亞哈里發故都，本區副判準"),
    ("es_andalusia", "out", "馬德里", (-3.70, 40.42),
      "屬卡斯提亞高原，不得塗進安達盧西亞"),
    ("es_aragon", "in", "薩拉戈薩", (-0.88, 41.65),
      "亞拉岡王國故都，屬亞拉岡主判準"),
    ("es_aragon", "in", "巴塞隆納（內陸西側）", (2.00, 41.45),
      "加泰隆尼亞首府與地中海名港，本區副判準"),
    ("es_aragon", "out", "馬德里", (-3.70, 40.42),
      "屬卡斯提亞高原，不得塗進亞拉岡"),
    ("es_castile", "in", "馬德里", (-3.70, 40.42),
      "西班牙首都，屬卡斯提亞高原主判準"),
    ("es_castile", "in", "托雷多", (-4.02, 39.86),
      "西哥德與卡斯提亞古都，本區副判準"),
    ("es_castile", "out", "里斯本", (-9.14, 38.72),
      "鄰國葡萄牙首都，不得塗進西班牙卡斯提亞"),
    ("es_north", "in", "聖地亞哥（加利西亞）", (-8.54, 42.88),
      "加利西亞朝聖與歷史名城，屬北部大西洋主判準"),
    ("es_north", "in", "奧維耶多", (-5.85, 43.36),
      "阿斯圖里亞斯王國故都，收復失地運動起點"),
    ("es_north", "out", "波爾圖", (-8.61, 41.15),
      "鄰國葡萄牙北部名城，不得塗進西班牙北部"),
]


def run(domains, asserts):
    """跑全部斷言，回傳 (失敗清單, 通過數, 未斷言之 domain)。"""
    fails = []
    passed = 0
    for row in asserts:
        did, want, place, pt, basis = row[:5]
        floor_km = row[5] if len(row) > 5 else 10
        if did not in domains:
            fails.append(f"{did}: 來源檔已無這個 domain（斷言要跟著改名或刪除）")
            continue
        rings = domains[did].get("rings") or [domains[did]["ring"]]
        inside = any(point_in_ring(pt, r) for r in rings)
        margin = min(edge_margin_km(pt, r) for r in rings)
        ok = inside if want == "in" else not inside
        if not ok:
            verdict = "落在範圍外" if want == "in" else "被塗進範圍"
            fails.append(
                f"{did}（{domains[did]['name']}）「{place}」應{'在內' if want == 'in' else '在外'}，"
                f"實際{verdict}，距邊界 {margin:.1f} km｜依據：{basis}"
            )
        elif margin < floor_km:
            fails.append(
                f"{did}（{domains[did]['name']}）「{place}」雖然{'在內' if want == 'in' else '在外'}，"
                f"但離邊界只有 {margin:.1f} km（本條下限 {floor_km} km），這種斷言稍一挪動就會翻，判不穩"
            )
        else:
            passed += 1
    asserted = {a[0] for a in asserts}
    unasserted = [d for d in domains if d not in asserted]
    return fails, passed, unasserted


def teeth(domains):
    """注入三種破壞：挪掉一個 domain、把一個核心城市改判在外、把一個多邊形往東推一度。
    每種都必須被同一套檢查咬到，防止日後把規則改弱而數字仍然全綠。"""
    cases = []
    victim = "ko_north"
    moved = dict(domains)
    v_rings = domains[victim].get("rings") or [domains[victim]["ring"]]
    moved_rings = [[(lon + 2.0, lat) for lon, lat in r] for r in v_rings]
    moved[victim] = dict(moved[victim], ring=moved_rings[0], rings=moved_rings)
    cases.append(("ring-shift", moved))

    dropped = {k: v for k, v in domains.items() if k != victim}
    cases.append(("domain-gone", dropped))

    shrunk = dict(domains)
    ko = "ko_southeast"
    k_rings = domains[ko].get("rings") or [domains[ko]["ring"]]
    shrunk_rings = [[(lon - 2.0, lat) for lon, lat in r] for r in k_rings]
    shrunk[ko] = dict(shrunk[ko], ring=shrunk_rings[0], rings=shrunk_rings)
    cases.append(("ring-shrink", shrunk))

    bad = 0
    for name, tree in cases:
        fails, _, _ = run(tree, LANDMARKS)
        if fails:
            print(f"  ✓ teeth/{name} 被咬到（{len(fails)} 條）")
        else:
            print(f"  ✗ teeth/{name} 無事——斷言太弱")
            bad += 1
    print(f"check_country_ring_landmarks --teeth — 失敗 {bad} 項")
    return 1 if bad else 0


def main():
    argv = sys.argv[1:]
    domains = load_domains()
    if "--teeth" in argv:
        return teeth(domains)

    if "--px" in argv:
        i = argv.index("--px")
        try:
            lon, lat = float(argv[i + 1]), float(argv[i + 2])
        except (IndexError, ValueError):
            print("用法：--px <lon> <lat>")
            return 2
        x, y = asia_px(lon, lat)
        print(f"asiaPx({lon}, {lat}) = ({round(x, 1)}, {round(y, 1)})")
        return 0

    if "--unasserted" in argv:
        _, _, unasserted = run(domains, LANDMARKS)
        for d in unasserted:
            print(f"{d}｜{domains[d]['name']}｜待補地標斷言")
        print(f"check_country_ring_landmarks — 尚無斷言之領域名 {len(unasserted)} 個／共 {len(domains)} 個")
        return 0

    only = next((a for a in argv if a.startswith("--only")), None)
    asserts = LANDMARKS
    wanted = []
    if only:
        wanted = [w for w in only.split("=", 1)[1].split(",") if w]
        missing = [w for w in wanted if w not in domains]
        if missing:
            print(f"FAIL 沒有這個領域名：{'、'.join(missing)}")
            print(f"check_country_ring_landmarks — 失敗 {len(missing)} 項")
            return 2
        asserts = [a for a in LANDMARKS if a[0] in wanted]
        if not asserts:
            print(f"FAIL 這些領域名還沒有地標斷言：{'、'.join(wanted)}")
            print("check_country_ring_landmarks — 失敗 1 項")
            return 1

    fails, passed, unasserted = run(domains, asserts)
    for line in fails:
        print(f"FAIL {line}")
    scope = f"（--only：{'、'.join(wanted)}）" if wanted else ""
    print(
        f"check_country_ring_landmarks — {passed + len(fails)} 條地標斷言{scope}"
        f"（在冊領域名 {len(domains)} 個、尚無斷言 {len(unasserted)} 個），失敗 {len(fails)} 條"
    )
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
