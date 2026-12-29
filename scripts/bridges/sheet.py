"""Puts the tabs "Bridges" and "Bridge kits" into the to-do spreadsheet and leaves its other tabs alone: sheet.py FILE.xlsx

table.txt    the list, by hand: kit, rank, color, what makes the bridge, lights, status
sizes.json   published sizes in feet from the Wikipedia article of each bridge
"""
import json
import sys
from pathlib import Path
from urllib.parse import quote

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter as col

HERE = Path(__file__).resolve().parent
KITS = {
    "suspension": ("Towers, two or four cables, hangers, stiffening truss or slim deck, anchorages", "Tower shape and height, main and side spans, sag, deck type, colors"),
    "cable-stayed": ("Masts, stays as a fan or a harp in one, two or four planes, box deck", "Mast shape (single, H, A, Y, diamond, arch), number of stays, spans, colors"),
    "cantilever truss": ("Deep steel truss that is tallest over the piers", "Spans, truss height at pier and middle, decks, colors"),
    "through arch": ("Steel arch above the road with hangers", "Span, rise, ribs, where the road passes, colors"),
    "deck arch": ("Arch below the road with columns on it", "Span, rise, number of ribs and columns, steel or concrete"),
    "deck truss": ("Truss below the road on tall piers", "Spans, truss depth, pier shape"),
    "through truss": ("Truss on both sides of the road", "Spans, truss shape, portals"),
    "trestle": ("Many equal spans just above the water, with humps for ships", "Bay length, pile shape, humps, second bridge beside it"),
    "stone arch": ("Row of stone or concrete arches", "Number of arches, spans, stone, lamps, statues"),
    "lift": ("Two towers, the road between them rises", "Tower shape, lift height, colors"),
}
HEAD, BAND = PatternFill("solid", fgColor="2F4A3A"), PatternFill("solid", fgColor="E4EBDD")
STATE = {"built": "CFE8CF", "test copy": "FFF0C2"}


def start(book, name, titles, widths):
    """A fresh tab in the place of the old one."""
    at = book.sheetnames.index(name) if name in book.sheetnames else len(book.sheetnames)
    if name in book.sheetnames:
        del book[name]
    ws = book.create_sheet(name, at)
    ws.append(titles)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[col(i)].width = w
        c = ws.cell(1, i)
        c.fill, c.font, c.alignment = HEAD, Font(bold=True, color="FFFFFF", name="Calibri"), Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[1].height = 48
    return ws


rows = [x.rstrip("\n").split("|") for x in (HERE / "table.txt").read_text().splitlines() if x.strip() and not x.startswith("#")]
sizes = json.loads((HERE / "sizes.json").read_text())
book = load_workbook(sys.argv[1])
ws = start(book, "Bridges", ["Rank", "Bridge", "State", "Kit", "Status", "Color", "Shade", "Color known from", "Opened", "Main span (ft)", "Whole length (ft)", "Tower height (ft)", "Height over water or ground (ft)", "Width (ft)",
                             "What makes it that bridge", "Lights at night", "Still to look up", "Latitude", "Longitude", "Source of the sizes"], [7, 34, 26, 17, 11, 28, 9, 13, 9, 10, 10, 10, 13, 9, 62, 44, 30, 11, 11, 46])
for article, name, state, kit, rank, words, shade, known, special, lights, status in sorted(rows, key=lambda r: int(r[4])):
    s = sizes[article]
    gaps = [n for k, n in (("main", "main span"), ("tower", "tower height"), ("under", "height"), ("width", "width"), ("lat", "place")) if s[k] is None and not (k == "tower" and kit not in ("suspension", "cable-stayed", "cantilever truss", "lift"))]
    link = "https://en.wikipedia.org/wiki/" + quote(article.replace(" ", "_"))
    ws.append([int(rank), name, state, kit, status, words, "", "the article" if known == "c" else "estimate", s["year"], s["main"], s["length"], s["tower"], s["under"], s["width"], special, lights, ", ".join(gaps), s["lat"], s["lon"], link])
    line = ws[ws.max_row]
    for c in line:
        c.alignment = Alignment(wrap_text=True, vertical="top")
    line[6].fill = PatternFill("solid", fgColor=shade[1:])
    if status in STATE:
        line[4].fill = PatternFill("solid", fgColor=STATE[status])
    for c in line[9:14]:
        c.number_format = "#,##0"
    line[19].hyperlink, line[19].font = link, Font(color="1F5FA8", underline="single")
    for c in line[17:19]:
        c.number_format = "0.0000"
ws.freeze_panes, ws.auto_filter.ref = "C2", ws.dimensions
kits = start(book, "Bridge kits", ["Kit", "Bridges", "Of these done", "What it is made of", "What changes from bridge to bridge"], [18, 10, 14, 70, 70])
for kit, (parts, varies) in KITS.items():
    n = kits.max_row + 1
    kits.append([kit, f"=COUNTIF(Bridges!$D:$D,A{n})", f'=COUNTIFS(Bridges!$D:$D,A{n},Bridges!$E:$E,"built")+COUNTIFS(Bridges!$D:$D,A{n},Bridges!$E:$E,"test copy")', parts, varies])
    for c in kits[n]:
        c.alignment = Alignment(wrap_text=True, vertical="top")
        if n % 2:
            c.fill = BAND
kits.freeze_panes = "B2"
assert {r[3] for r in rows} <= set(KITS), {r[3] for r in rows} - set(KITS)
book.save(sys.argv[1])
print(len(rows), "bridges,", sum(r[7] == "c" for r in rows), "colors from the articles,", {k: sum(r[3] == k for r in rows) for k in KITS})
