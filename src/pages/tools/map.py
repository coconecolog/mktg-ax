"""WebOpsKit 開拓マップ（金曜のX投稿・noteの振り返り用）
使い方: python3 map.py blueprint.json week.json out.png [dark|light]（省略時は dark）
blueprint.json = 全体の設計図（毎週は変えない）
week.json      = その週の状態 {"week":1,"title":"...","done":[...],"this_week":[...]}
ほかのX画像（tools/render.py）と同じ枠・色（Green Bronze）にそろえている
"""
import base64, json, os, re, sys
from xml.sax.saxutils import escape
import cairosvg

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1200, 675
FONT = "Noto Sans CJK JP"
ROW_Y0, ROW_GAP, NODE_H = 254, 40, 32
PANEL = (64, 204, 1136, 584)

THEMES = {
    "light": dict(bg="#faf9f9", text="#0b0b12", sub="#4f5057", mu="#74757c", panel="#ececee",
                  open="#f7f6f4", open_line="#c9c4ba", fog="#d6d6da", fog_hatch="#c4c4c9", fog_text="#9a9aa1",
                  done="#665334", done_text="#ffffff", todo="#ffffff", todo_line="#b9b9bf", todo_text="#74757c",
                  line_on="#665334", line_off="#c4c4c9", week="#0b0b12", week_text="#ffffff",
                  badge="#665334", rule="#d9d9dd", bar="#cdcdd2", icon_invert=False),
    "dark": dict(bg="#0b0b12", text="#f4f2ee", sub="#b9b6ae", mu="#8c8a84", panel="#15151d",
                 open="#1b1b24", open_line="#3a372f", fog="#0b0b12", fog_hatch="#1f1f28", fog_text="#3e3d44",
                 done="#8a7048", done_text="#ffffff", todo="#15151d", todo_line="#45434a", todo_text="#8c8a84",
                 line_on="#c3a26e", line_off="#38363d", week="#e2c48e", week_text="#0b0b12",
                 badge="#8a7048", rule="#2a2a33", bar="#2f2e35", icon_invert=True),
}


def t(x, y, s, size, fill, weight=400, anchor="start", extra=""):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" fill="{fill}" '
            f'font-weight="{weight}" text-anchor="{anchor}" {extra}>{escape(s)}</text>')


def icon(c, x, y, size):
    svg = open(os.path.join(HERE, "meerkat.svg"), encoding="utf-8").read()
    if c["icon_invert"]:
        svg = svg.replace("#111111", "#f4f2ee")
    vb = re.search(r'viewBox="([^"]+)"', svg).group(1)
    inner = svg[svg.index(">") + 1: svg.rindex("</svg>")]
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="{vb}">{inner}</svg>'


def render(bp, wk, theme):
    c = THEMES[theme]
    cols, nodes = bp["columns"], {n["id"]: n for n in bp["nodes"]}

    def bx(n):
        col = cols[n["col"]]
        return col["x"], ROW_Y0 + n["row"] * ROW_GAP, col["w"], (n.get("span", 1) - 1) * ROW_GAP + NODE_H

    box = {i: bx(n) for i, n in nodes.items()}
    done, week = set(wk.get("done", [])) & set(nodes), set(wk.get("this_week", []))
    total, nd = len(nodes), len(done)

    o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>'
         f'<pattern id="h" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
         f'<line x1="0" y1="0" x2="0" y2="10" stroke="{c["fog_hatch"]}" stroke-width="3"/></pattern></defs>',
         f'<rect width="{W}" height="{H}" fill="{c["bg"]}"/>']

    # 枠（ほかのX画像と同じ）
    o.append(t(64, 84, "WebOpsKit", 30, c["text"], 700))
    badge = f"開拓マップ  W{wk.get('week', '')}"
    bw = 30 * len(badge) * 0.62 + 36
    o.append(f'<rect x="{W - 64 - bw:.1f}" y="46" width="{bw:.1f}" height="44" rx="6" fill="{c["badge"]}"/>')
    o.append(t(W - 64 - bw / 2, 76, badge, 22, "#ffffff", 700, "middle"))
    o.append(t(64, 150, wk.get("title", ""), 40, c["text"], 700))
    o.append(t(64, 188, f"R1 現状分析  {nd}/{total} 開拓（{round(nd / total * 100)}%）", 20, c["sub"], 500))
    px = 360
    o.append(f'<rect x="{px}" y="175" width="220" height="12" rx="6" fill="{c["bar"]}"/>')
    o.append(f'<rect x="{px}" y="175" width="{220 * nd / total:.1f}" height="12" rx="6" fill="{c["done"]}"/>')
    # 凡例
    lx = 700
    for lab, f, s, d in [("開拓済み", c["done"], c["done"], ""), ("まだ", c["todo"], c["todo_line"], 'stroke-dasharray="4 3"'),
                         ("今週", "none", c["week"], 'stroke-dasharray="6 4"')]:
        o.append(f'<rect x="{lx}" y="172" width="22" height="16" rx="4" fill="{f}" stroke="{s}" stroke-width="2" {d}/>')
        o.append(t(lx + 30, 186, lab, 16, c["mu"], 500))
        lx += 52 + 17 * len(lab)

    x0, y0, x1, y1 = PANEL
    o.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="8" fill="{c["panel"]}"/>')

    # 地域
    for r in bp["regions"]:
        if r["open"]:
            o.append(f'<rect x="{r["x"]}" y="{r["y"]}" width="{r["w"]}" height="{r["h"]}" rx="8" '
                     f'fill="{c["open"]}" stroke="{c["open_line"]}" stroke-width="1.5"/>')
            o.append(t(r["x"] + r["w"] - 12, r["y"] + 24, r["label"], 14, c["mu"], 700, "end"))
        else:
            o.append(f'<rect x="{r["x"]}" y="{r["y"]}" width="{r["w"]}" height="{r["h"]}" rx="8" fill="{c["fog"]}"/>')
            o.append(f'<rect x="{r["x"]}" y="{r["y"]}" width="{r["w"]}" height="{r["h"]}" rx="8" fill="url(#h)"/>')
            o.append(t(r["x"] + r["w"] / 2, r["y"] + 24, r["label"], 14, c["fog_text"], 700, "middle"))
    for f in bp.get("fog", []):
        o.append(f'<rect x="{f["x"]}" y="{f["y"]}" width="{f["w"]}" height="{f["h"]}" rx="8" fill="{c["fog"]}" '
                 f'stroke="{c["fog_text"]}" stroke-width="1.5" stroke-dasharray="5 5"/>')
        o.append(t(f["x"] + f["w"] / 2, f["y"] + f["h"] / 2 + 10, "？？？", 28, c["fog_text"], 700, "middle"))
    for col in cols:
        o.append(t(col["x"], 240, col["label"], 13, c["mu"], 700))

    # 線
    for a, b in bp["edges"]:
        ax, ay, aw, ah = box[a]; bx2, by2, bw2, bh2 = box[b]
        lit = a in done and b in done
        if nodes[a]["col"] == nodes[b]["col"]:
            d = f"M{ax + aw / 2} {ay + ah} V{by2}"
        else:
            ya, yb = ay + ah / 2, by2 + bh2 / 2
            if nodes[b].get("span", 1) > 1:
                yb = min(max(ya, by2 + 10), by2 + bh2 - 10)
            mx = (ax + aw + bx2) / 2
            d = f"M{ax + aw} {ya} H{mx} V{yb} H{bx2}"
        o.append(f'<path d="{d}" fill="none" stroke="{c["line_on"] if lit else c["line_off"]}" stroke-width="1.6" '
                 f'{"" if lit else "stroke-dasharray=\"3 4\""}/>')

    # 箱
    for i, n in nodes.items():
        x, y, w, h = box[i]
        on = i in done
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{c["done"] if on else c["todo"]}" '
                 f'stroke="{c["done"] if on else c["todo_line"]}" stroke-width="1.5" '
                 f'{"" if on else "stroke-dasharray=\"4 3\""}/>')
        tc = c["done_text"] if on else c["todo_text"]
        if n.get("sub") and h > NODE_H:
            o.append(t(x + w / 2, y + h / 2 - 2, n["label"], 15, tc, 700, "middle"))
            o.append(t(x + w / 2, y + h / 2 + 18, n["sub"], 12, tc, 400, "middle", 'opacity="0.85"'))
        else:
            o.append(t(x + w / 2, y + h / 2 + 5, n["label"], 14, tc, 700 if on else 500, "middle"))

    # 今週の枠
    if week:
        ws = [box[i] for i in week if i in box]
        fx = min(b[0] for b in ws) - 8; fy = min(b[1] for b in ws) - 8
        fx2 = max(b[0] + b[2] for b in ws) + 8; fy2 = max(b[1] + b[3] for b in ws) + 8
        o.append(f'<rect x="{fx}" y="{fy}" width="{fx2 - fx}" height="{fy2 - fy}" rx="10" fill="none" '
                 f'stroke="{c["week"]}" stroke-width="2.5" stroke-dasharray="8 5"/>')
        o.append(f'<rect x="{fx2 - 62}" y="{fy - 11}" width="54" height="22" rx="11" fill="{c["week"]}"/>')
        o.append(t(fx2 - 35, fy + 5, "今週", 13, c["week_text"], 700, "middle"))

    # フッター
    o.append(f'<line x1="64" y1="598" x2="{W - 64}" y2="598" stroke="{c["rule"]}" stroke-width="2"/>')
    o.append(t(64, 642, "MeerKitLab", 22, c["text"], 700))
    o.append(t(W - 124, 643, "meerkitlab.com/tools/webopskit", 22, c["sub"], 500, "end"))
    o.append(icon(c, W - 110, 612, 46))
    o.append("</svg>")
    return "\n".join(o)


if __name__ == "__main__":
    a = sys.argv[1:] + [None] * 4
    bp = json.load(open(a[0] or "blueprint.json", encoding="utf-8"))
    wk = json.load(open(a[1] or "week.json", encoding="utf-8"))
    out, theme = a[2] or "map.png", a[3] or "dark"
    cairosvg.svg2png(bytestring=render(bp, wk, theme).encode(), write_to=out, output_width=W, output_height=H)
    print(out)
