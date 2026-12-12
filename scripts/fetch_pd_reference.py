#!/usr/bin/env python3
"""fetch_pd_reference.py — 把盤點裡已選定的 Commons 原圖下載到倉外。

原圖只可作轉繪參考，不准進 public/。落地目錄：

    ~/.historyfirst-portrait-refs/<era>/<id>.<ext>

用法：
  python3 scripts/fetch_pd_reference.py --list --country=korea   # 唯讀，不落盤
  python3 scripts/fetch_pd_reference.py --country=korea          # 下載選定原圖

每一筆選定原圖印一行「來源｜授權｜尺寸｜md5」。
最後一行固定為「盤點 N 筆｜可落地 M 筆」。

可落地只計免署名（license_class 為 ok，即公有領域或 CC0）且已有 chosen 的人物。
須署名的 CC BY／CC BY-SA 仍會逐筆列出，並在非 --list 時一併下載，但不計入可落地。
韓國五人裡王建是 CC BY-SA，因此可落地為四筆。
"""

import argparse
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qsrc import ssl_context  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
REFS = Path.home() / ".historyfirst-portrait-refs"
API = "https://commons.wikimedia.org/w/api.php"
UA = "historyfirst-portrait-refs/1.0 (local research; reference download)"
COUNTRIES = ("korea", "thailand", "vietnam", "malaysia")
MIME_EXT = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/tiff": "tif",
}


def assert_outside_repo(path: Path) -> None:
    resolved = path.resolve()
    repo = ROOT.resolve()
    if resolved == repo or repo in resolved.parents:
        raise SystemExit(f"拒絕寫入倉內：{resolved}")


def load_report(country: str) -> dict:
    path = ROOT / "reports" / f"portraits-pd-{country}.json"
    if not path.is_file():
        raise SystemExit(f"找不到 {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def landable(person: dict) -> bool:
    chosen = person.get("chosen")
    if not isinstance(chosen, dict) or not chosen.get("commons_file"):
        return False
    return chosen.get("license_class") == "ok"


def ext_of(chosen: dict) -> str:
    mime = str(chosen.get("mime") or "")
    if mime in MIME_EXT:
        return MIME_EXT[mime]
    name = str(chosen.get("commons_file") or "")
    suffix = Path(name).suffix.lower().lstrip(".")
    if suffix == "jpeg":
        return "jpg"
    return suffix or "jpg"


def dest_for(person: dict) -> Path:
    chosen = person["chosen"]
    return REFS / person["era"] / f"{person['id']}.{ext_of(chosen)}"


def existing_ref(person: dict) -> Path | None:
    folder = REFS / person["era"]
    if not folder.is_dir():
        return None
    prefix = person["id"] + "."
    hits = sorted(p for p in folder.iterdir() if p.is_file() and p.name.startswith(prefix))
    return hits[0] if hits else None


def file_md5(path: Path) -> str:
    return hashlib.md5(path.read_bytes()).hexdigest()


def image_size(path: Path) -> tuple[int, int] | None:
    try:
        from PIL import Image
    except Exception:
        return None
    with Image.open(path) as im:
        return im.size


def api_imageinfo(title: str, thumb_width: int = 1920) -> dict:
    params = {
        "action": "query",
        "titles": title,
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "iiurlwidth": str(thumb_width),
        "format": "json",
    }
    url = API + "?" + urllib.parse.urlencode(params)
    last = ""
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60, context=ssl_context()) as resp:
                body = resp.read().decode("utf-8", "replace")
            if not body.strip():
                last = "空回應"
            else:
                data = json.loads(body)
                pages = data.get("query", {}).get("pages", {})
                for page in pages.values():
                    info = (page.get("imageinfo") or [None])[0]
                    if info and info.get("url"):
                        return info
                last = "沒有 imageinfo"
        except Exception as exc:
            last = str(exc)
        wait = 12 * (attempt + 1) if "429" in last else 3 * (attempt + 1)
        time.sleep(wait)
    raise RuntimeError(f"{title}：{last}")


def download_once(url: str, dest: Path) -> None:
    """只試一次。429 不在這裡空等，改由上層改抓縮圖。"""
    assert_outside_repo(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=120, context=ssl_context()) as resp:
            data = resp.read()
    except Exception as exc:
        raise RuntimeError(f"下載失敗 {url}：{exc}") from exc
    if not data:
        raise RuntimeError(f"下載失敗 {url}：空檔")
    partial = dest.with_suffix(dest.suffix + ".part")
    assert_outside_repo(partial)
    partial.write_bytes(data)
    partial.replace(dest)


def fetch_reference(person: dict) -> Path:
    """先取原圖。原圖若被限流，改存比原圖更小的縮圖（寬度小於原圖才會是真正的縮圖）。"""
    chosen = person["chosen"]
    info = api_imageinfo(chosen["commons_file"])
    dest = dest_for(person)
    try:
        download_once(info["url"], dest)
        return dest
    except RuntimeError as exc:
        if "429" not in str(exc):
            raise
    last = "原圖被限流"
    for width in (960, 640, 320):
        thumb_info = api_imageinfo(chosen["commons_file"], width)
        thumb = thumb_info.get("thumburl") or ""
        if not thumb or "thumb" not in thumb:
            last = f"{width}px 沒有獨立縮圖"
            continue
        ext = Path(urllib.parse.urlparse(thumb).path).suffix.lower().lstrip(".") or "jpg"
        if ext == "jpeg":
            ext = "jpg"
        thumb_dest = REFS / person["era"] / f"{person['id']}.{ext}"
        try:
            download_once(thumb, thumb_dest)
        except RuntimeError as exc:
            last = str(exc)
            if "429" not in last:
                raise
            time.sleep(15)
            continue
        print(f"{person['id']} 原圖被限流，改存 {width}px 縮圖參考", file=sys.stderr)
        return thumb_dest
    raise RuntimeError(last)


def describe(person: dict, md5: str, width, height) -> str:
    chosen = person["chosen"]
    return f"{chosen.get('commons_file')}｜{chosen.get('license')}｜{width}x{height}｜{md5}"


def main() -> int:
    parser = argparse.ArgumentParser(description="下載 Commons 頭像參考原圖到倉外")
    parser.add_argument("--country", required=True)
    parser.add_argument("--list", action="store_true", help="唯讀，不下載、不寫檔")
    args = parser.parse_args()
    if args.country not in COUNTRIES:
        print(f"未知國家 {args.country}（只接受 {'、'.join(COUNTRIES)}）", file=sys.stderr)
        return 1
    report = load_report(args.country)
    people = report.get("people") or []
    failures = 0
    for person in people:
        chosen = person.get("chosen")
        if not isinstance(chosen, dict) or not chosen.get("commons_file"):
            continue
        width = chosen.get("width") or "?"
        height = chosen.get("height") or "?"
        if args.list:
            existing = existing_ref(person)
            digest = file_md5(existing) if existing else "未下載"
            if existing:
                size = image_size(existing)
                if size:
                    width, height = size
            print(describe(person, digest, width, height))
            continue
        try:
            dest = existing_ref(person)
            if dest is None:
                dest = fetch_reference(person)
                time.sleep(8)
            size = image_size(dest)
            if size:
                width, height = size
            print(describe(person, file_md5(dest), width, height))
        except Exception as exc:
            failures += 1
            print(f"{person.get('id')} 下載失敗：{exc}", file=sys.stderr)
    ready = sum(1 for person in people if landable(person))
    print(f"盤點 {len(people)} 筆｜可落地 {ready} 筆")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
