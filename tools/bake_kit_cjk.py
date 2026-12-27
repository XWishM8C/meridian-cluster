#!/usr/bin/env python3
"""bake_kit_cjk.py - extend the kit's centre-page fonts for Japanese.

* kit/runtime/fonts/cjk.json is kept as the Chinese family.  Existing glyphs
  and bitmaps are left untouched; a few missing kanji used by the app's own
  (Chinese or kanji-only Japanese) UI strings are appended at the bottom, if
  the atlas still fits its 1024 x 2048 budget.
* kit/runtime/fonts/ja.json is a new family for any centre-page string that
  contains kana.  It carries full hiragana/katakana, punctuation/fullwidth
  forms, ASCII/Latin copied from cjk.json, the current app/kit UI strings and
  a curated Japanese UI vocabulary.  kit/runtime/fonts.js routes kana strings
  to it; kanji-only strings stay with cjk.
* Japanese kanji-only labels therefore need their kanji in cjk.json.  The
  script reports the characters it had to add (and anything it could not fit).
  Re-run it after the UI strings change.

Source font: Noto Sans SC (variable, OFL 1.1), C:\\Windows\\Fonts\\NotoSansSC-VF.ttf
    python tools/bake_kit_cjk.py [font.ttf]
"""
import base64
import hashlib
import json
import os
import re
import sys
import zlib
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / 'kit' / 'runtime' / 'fonts'
CJK = KIT / 'cjk.json'
JA = KIT / 'ja.json'
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
FONT = Path(os.environ.get('NOTO_SC', ARGS[0] if ARGS else r'C:\Windows\Fonts\NotoSansSC-VF.ttf'))
FULL = '--full' in sys.argv[1:]          # keep old/curated glyphs (bigger atlas)
SIZE = 40
WEIGHT = 500
ATLAS_W = 1024
MAX_H = 2048
TILE = 40
ANCHOR = (2, 33)
SLOT_GAP = 42                  # same grid style as kit/tools/sheet_glyphs.py

UI_FILES = ['apps/meridian_cluster/app.json']
UI_DIRS = ['apps/meridian_cluster', 'kit/runtime', 'kit/runtime/locales']

# Common words/labels a Japanese centre page may use.  Only their CJK chars
# matter here; kana comes from full ranges.  Kept deliberately broad so that a
# later translation usually needs no rebuild for kanji-only labels.
CURATED = (
    '設定 地図 音楽 歌詞 言語 表示 非表示 開始 停止 接続 待機 車両 速度 距離 温度 燃費 時計 回転 制限 '
    '冷間 純正 通知 空間 燃料 容量 電話 着信 通話 保持 案内 到着 出口 車線 現在 電源 映像 音声 画面 '
    '項目 選択 変更 戻る 完了 準備 起動 終了 更新 確認 保存 削除 追加 編集 自動 手動 固定 大 小 中 '
    '長い 短い 文字 切替 曲 再生 一時停止 次へ 前へ 音量 消音 左 右 前 後 上 下 内 外 運転 走行 停車 '
    '駐車 警告 故障 異常 正常 検索 読込 待機中 起動中 停止中 準備中 更新中 失敗 成功 情報 お知らせ '
    'ナビ ルート 目的地 時間 分 秒 マイル メートル 回転数 油温 水温 外気温 日付 曜日 月 日 年 週 平均 '
    '消費 残量 航続 外気 個人 快適 運動 標準 節約 再起動 再試行 利用可能 利用不可 有効 無効 有効化 '
    '無効化 詳細 基本 高度 一般 日本語 英語 中国語 携帯 履歴 連絡先 操作 補助 通知設定 省電力 '
    '車載 起動時 自動起動 表示設定 画面設定 音声設定 地図設定 音楽設定 歌詞設定 言語設定 '
    '接続状態 未接続 接続中 受信中 送信中 再生中 一時停止中 停止済 準備完了 起動完了 更新完了 '
    '読み込み 読み込み中 検索中 処理中 待機中 完了済 失敗済 エラー 警告中 正常動作 故障中 '
    '走行距離 平均燃費 瞬間燃費 航続距離 外気温度 水温 油温 エンジン回転数 制限速度 速度制限 '
    'マップ 地図表示 音楽再生 歌詞表示 テキスト スクロール 長文 短文 固定表示 自動表示 手動設定 '
    '設定画面 操作画面 車両情報 車両設定 接続情報 電話情報 音楽情報 ナビ情報 システム情報 '
    'バージョン 更新情報 著作権 ライセンス 利用規約 プライバシー 免責事項'
)
RANGES_JA = (
    (0x2010, 0x2027), (0x2040, 0x2040), (0x3000, 0x303F), (0x3040, 0x309F), (0x30A0, 0x30FF),
    (0xFF01, 0xFF60), (0xFF61, 0xFF9F),
)
KANA = [(0x3040, 0x309F), (0x30A0, 0x30FF), (0xFF61, 0xFF9F)]


def is_kana(cp):
    return any(a <= cp <= b for a, b in KANA)


def is_cjk(cp):
    return 0x4e00 <= cp <= 0x9fff


def make_font(path):
    font = ImageFont.truetype(str(path), SIZE, layout_engine=ImageFont.Layout.BASIC)
    try:
        font.set_variation_by_axes([WEIGHT])
    except Exception:
        pass
    return font


def new_glyph(font, cp, missing):
    """Render cp with Noto at 40 px; return {w,h,left,top,adv,data} or None."""
    image = Image.new('L', (TILE, TILE), 0)
    ImageDraw.Draw(image).text(ANCHOR, chr(cp), fill=255, font=font, anchor='ls')
    tile = image.tobytes()
    if tile == missing or not any(tile):
        return None
    bbox = image.getbbox()
    if not bbox:
        return None
    x0, y0, x1, y1 = bbox
    data = b''.join(tile[y * TILE + x0:y * TILE + x1] for y in range(y0, y1))
    return {
        'w': x1 - x0, 'h': y1 - y0, 'left': x0 - ANCHOR[0], 'top': y0 - ANCHOR[1],
        'adv': round(float(font.getlength(chr(cp))), 2), 'data': data,
    }


def decode_alpha(doc):
    s = doc['sizes'][0]
    return bytearray(zlib.decompress(base64.b64decode(s['alpha']))), s


def ui_chars():
    chars = set()
    files = []
    for rel in UI_FILES:
        p = ROOT / rel
        if p.is_file():
            files.append(p)
    for d in UI_DIRS:
        p = ROOT / d
        if not p.is_dir():
            continue
        # page-words.js and other new files are included; locales are JSON
        files += sorted(q for q in p.glob('*.js'))
        files += sorted(q for q in p.glob('*.json'))
    files = sorted(set(files))                # app.json is also in UI_FILES
    for p in files:
        try:
            s = p.read_text(encoding='utf8')
        except Exception:
            continue
        for ch in s:
            cp = ord(ch)
            if 0x2000 <= cp <= 0x30ff or 0x4e00 <= cp <= 0x9fff or 0xff00 <= cp <= 0xffef:
                chars.add(ch)
    return chars, files


def maxrects(items, height):
    """Pack (w,h,key) rectangles into 1024 x height; return {key:(x,y)} or None."""
    free = [(0, 0, ATLAS_W, height)]
    pos = {}
    for w, h, key in sorted(items, key=lambda t: (-(t[0] * t[1]), -t[1])):
        best = None
        for i, (fx, fy, fw, fh) in enumerate(free):
            if fw < w or fh < h:
                continue
            lw, lh = fw - w, fh - h
            score = (min(lw, lh), max(lw, lh))
            if best is None or score < best[0]:
                best = (score, i)
        if best is None:
            return None
        _, i = best
        fx, fy, fw, fh = free.pop(i)
        px, py = fx, fy
        pos[key] = (px, py)
        new = []
        for (rx, ry, rw, rh) in free:
            if px >= rx + rw or px + w <= rx or py >= ry + rh or py + h <= ry:
                new.append((rx, ry, rw, rh))
                continue
            if px > rx:
                new.append((rx, ry, px - rx, rh))
            if px + w < rx + rw:
                new.append((px + w, ry, rx + rw - (px + w), rh))
            if py > ry:
                new.append((rx, ry, rw, py - ry))
            if py + h < ry + rh:
                new.append((rx, py + h, rw, ry + rh - (py + h)))
        if px + w < fx + fw:
            new.append((px + w, fy, fx + fw - (px + w), h))
        if py + h < fy + fh:
            new.append((fx, py + h, fw, fy + fh - (py + h)))
        new = list(set(new))
        keep = []
        for a in new:
            ax, ay, aw, ah = a
            if any(a != b and b[0] <= ax and b[1] <= ay and b[0] + b[2] >= ax + aw and b[1] + b[3] >= ay + ah for b in new):
                continue
            keep.append(a)
        free = keep
    return pos


def rebuild_cjk(doc, font, chars, missing, full=False):
    """Repack cjk.json.

    Default (lean): keep every non-kana character used by the current UI strings
    plus the existing ASCII/punctuation glyphs; drop CJK glyphs no current UI
    string uses and do not add curated extras.  --full keeps the old glyphs and
    curated kanji when they fit.  Returns (added, dropped, rows)."""
    alpha, s = decode_alpha(doc)
    W = s['atlasW']
    if W != ATLAS_W:
        raise SystemExit('unexpected cjk atlas width %s' % W)
    entries = {}
    for k, g in s['glyphs'].items():
        cp = int(k)
        w, h = g[2], g[3]
        data = b''
        if w and h:
            data = b''.join(alpha[(g[1] + yy) * W + g[0]:(g[1] + yy) * W + g[0] + w] for yy in range(h))
        entries[cp] = {'w': w, 'h': h, 'left': g[4], 'top': g[5], 'adv': g[6], 'data': data}
    required = set(cp for cp in entries if not is_cjk(cp))      # Latin, digits, punctuation
    if 0x3000 not in entries:                                    # ideographic space (full-width)
        entries[0x3000] = {'w': 0, 'h': 0, 'left': 0, 'top': 0, 'adv': 40.0, 'data': b''}
        required.add(0x3000)
    ui = set(ord(ch) for ch in chars if not is_kana(ord(ch)))
    added = []
    for cp in sorted(ui):
        if cp in entries:
            required.add(cp)
            continue
        g = new_glyph(font, cp, missing)
        if not g:
            continue
        entries[cp] = {'w': g['w'], 'h': g['h'], 'left': g['left'], 'top': g['top'], 'adv': g['adv'], 'data': g['data']}
        required.add(cp); added.append(chr(cp))
    # optional only in --full mode: curated kanji not already in the atlas
    curated_new = []
    if full:
        for ch in CURATED:
            cp = ord(ch)
            if ch.strip() == '' or is_kana(cp) or cp in entries:
                continue
            g = new_glyph(font, cp, missing)
            if not g:
                continue
            entries[cp] = {'w': g['w'], 'h': g['h'], 'left': g['left'], 'top': g['top'], 'adv': g['adv'], 'data': g['data']}
            curated_new.append(cp)
    old_optional = [cp for cp in entries if is_cjk(cp) and cp not in required and cp not in curated_new]
    keys = set(entries.keys()) if full else set(required)
    dropped = [] if full else [cp for cp in entries if cp not in keys]

    def pack(ks):
        items = [(entries[cp]['w'], entries[cp]['h'], cp) for cp in ks if entries[cp]['w'] and entries[cp]['h']]
        return maxrects(items, MAX_H)

    pos = pack(keys)
    if pos is None and full:
        # first give up newly added curated words, then old CJK glyphs that no
        # current UI string uses (required UI glyphs are never dropped)
        for cp in curated_new:
            keys.discard(cp); dropped.append(cp)
        pos = pack(keys)
    if pos is None and full:
        for cp in old_optional:
            keys.discard(cp); dropped.append(cp)
        pos = pack(keys)
    if pos is None:
        missing_required = ''.join(chr(cp) for cp in sorted(required) if cp not in keys)
        raise SystemExit('cjk atlas cannot fit required UI glyphs; missing ' + missing_required)
    height = max([pos[cp][1] + entries[cp]['h'] for cp in keys if cp in pos and entries[cp]['h']] or [1])
    new_alpha = bytearray(height * W)
    out_glyphs = {}
    for cp in sorted(keys):
        e = entries[cp]
        if cp in pos and e['w'] and e['h']:
            x, y = pos[cp]
            for yy in range(e['h']):
                new_alpha[(y + yy) * W + x:(y + yy) * W + x + e['w']] = e['data'][yy * e['w']:(yy + 1) * e['w']]
        else:
            x = y = 0
        out_glyphs[str(cp)] = [x, y, e['w'], e['h'], e['left'], e['top'], e['adv']]
    s['atlasH'] = height
    s['alpha'] = base64.b64encode(zlib.compress(bytes(new_alpha), 9)).decode()
    s['glyphs'] = out_glyphs
    doc['cacheKey'] = hashlib.sha256(bytes(new_alpha)).hexdigest()[:16]
    return added, [chr(cp) for cp in dropped], height


def pack_ja(font, desired, base_glyphs, base_alpha, base_W, missing):
    """Build a fresh ja atlas.  Existing cjk bitmaps are reused for chars cjk
    already has; the rest come from Noto."""
    entries = []
    for ch in sorted(desired):
        cp = ord(ch)
        if cp == 0:
            continue
        if str(cp) in base_glyphs and cp < 0x10000:
            g = base_glyphs[str(cp)]
            w, h = g[2], g[3]
            data = b''
            if w and h:
                x, y = g[0], g[1]
                data = b''.join(base_alpha[(y + yy) * base_W + x:(y + yy) * base_W + x + w] for yy in range(h))
            entries.append({'cp': cp, 'w': w, 'h': h, 'left': g[4], 'top': g[5], 'adv': g[6], 'data': data})
        else:
            g = new_glyph(font, cp, missing)
            if g:
                entries.append({'cp': cp, 'w': g['w'], 'h': g['h'], 'left': g['left'], 'top': g['top'], 'adv': g['adv'], 'data': g['data']})
    # ideographic space is blank in Noto, so give it the full-width advance
    if not any(e['cp'] == 0x3000 for e in entries):
        entries.append({'cp': 0x3000, 'w': 0, 'h': 0, 'left': 0, 'top': 0, 'adv': 40.0, 'data': b''})
    # shelf pack: tall boxes first, then wide; zero-size glyphs stay at 0,0
    items = [e for e in entries if e['w'] and e['h']]
    empties = [e for e in entries if not (e['w'] and e['h'])]
    items.sort(key=lambda e: (-e['h'], -e['w']))
    x = y = row_h = 0
    for e in items:
        if x + e['w'] > ATLAS_W:
            x = 0; y += row_h; row_h = 0
        e['x'], e['y'] = x, y
        x += e['w']
        if e['h'] > row_h:
            row_h = e['h']
    height = y + row_h if items else 1
    for e in empties:
        e['x'] = e['y'] = 0
    if height > MAX_H:
        raise SystemExit('ja atlas needs %d rows (> %d); trim curated/vocabulary' % (height, MAX_H))
    alpha = bytearray(W * height) if False else bytearray(height * ATLAS_W)
    glyphs = {}
    for e in entries:
        w, h = e['w'], e['h']
        if w and h:
            for yy in range(h):
                alpha[(e['y'] + yy) * ATLAS_W + e['x']:(e['y'] + yy) * ATLAS_W + e['x'] + w] = e['data'][yy * w:(yy + 1) * w]
        glyphs[str(e['cp'])] = [e['x'], e['y'], w, h, e['left'], e['top'], e['adv']]
    alpha = bytes(alpha)
    return {
        'family': 'ja',
        'source': 'Noto Sans SC (OFL-1.1)',
        'cacheKey': hashlib.sha256(alpha).hexdigest()[:16],
        'sizes': [{
            'size': SIZE, 'ascent': 47, 'descent': 12, 'atlasW': ATLAS_W, 'atlasH': height,
            'alpha': base64.b64encode(zlib.compress(alpha, 9)).decode(),
            'glyphs': glyphs,
        }],
    }, height, len(glyphs)


def main():
    if not FONT.is_file():
        raise SystemExit('font not found: %s' % FONT)
    font = make_font(FONT)
    # new_glyph compares the tile with the missing-glyph tile; make that tile
    miss_img = Image.new('L', (TILE, TILE), 0)
    ImageDraw.Draw(miss_img).text(ANCHOR, chr(0x10ffff), fill=255, font=font, anchor='ls')
    missing = miss_img.tobytes()
    doc = json.loads(CJK.read_text(encoding='utf8'))
    chars, files = ui_chars()
    cjk_added, cjk_dropped, cjk_h = rebuild_cjk(doc, font, chars, missing, full=FULL)
    CJK.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf8')

    # ja: current UI corpus + full kana + ASCII/punctuation + existing Latin.
    # --full adds the whole punctuation/fullwidth ranges and curated kanji.
    base_alpha, s = decode_alpha(doc)
    base_glyphs = s['glyphs']
    base_W, base_H = s['atlasW'], s['atlasH']
    desired = set(chars)
    desired.add('\u3000')
    for cp in range(0x20, 0x7f):
        desired.add(chr(cp))
    for a, b in ((0x3040, 0x309F), (0x30A0, 0x30FF)):
        for cp in range(a, b + 1):
            desired.add(chr(cp))
    # all non-CJK glyphs already in cjk (ASCII, punctuation, existing marks)
    for k in base_glyphs:
        cp = int(k)
        if not is_cjk(cp) and not is_kana(cp):
            desired.add(chr(cp))
    if FULL:
        for a, b in RANGES_JA:
            for cp in range(a, b + 1):
                desired.add(chr(cp))
        desired |= {ch for ch in CURATED if ch.strip()}
    # only characters the font (or existing cjk) can supply
    ja_doc, ja_h, ja_n = pack_ja(font, desired, base_glyphs, base_alpha, base_W, missing)
    JA.write_text(json.dumps(ja_doc, ensure_ascii=False, separators=(',', ':')), encoding='utf8')

    print('UI files scanned:', len(files), 'mode:', 'full' if FULL else 'lean')
    print('cjk: %d rows, %d glyphs; new UI chars added %d%s' % (cjk_h, len(s['glyphs']), len(cjk_added), (': ' + ''.join(cjk_added)) if cjk_added else ''))
    print('cjk: dropped %d optional glyphs%s' % (len(cjk_dropped), (' (' + ''.join(cjk_dropped[:40]) + ('...' if len(cjk_dropped) > 40 else '') + ')') if cjk_dropped else ''))
    print('ja: %d rows, %d glyphs, %d bytes' % (ja_h, ja_n, JA.stat().st_size))


if __name__ == '__main__':
    main()
