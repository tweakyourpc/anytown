"""Puts the tab "Boats" into the to-do spreadsheet and leaves its other tabs alone: boats.py FILE.xlsx

boats.txt holds the boats that are planned; the ones the game has are listed here.
"""
import sys
from pathlib import Path

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Font, PatternFill

HAVE = (("Runabout", "Sea, large lakes, wide rivers"), ("Pontoon boat", "Lakes and calm water"), ("Motor yacht", "Sea"), ("Sailboat", "Sea and large lakes"), ("Shrimp boat", "Sea"), ("Kayak", "Nearly everywhere"), ("Canoe", "Lakes and rivers"), ("Raft", "Whitewater rivers"), ("Inflatable boat", "Small lakes"))
GREEN, BLUE, HEAD = (PatternFill("solid", fgColor=c) for c in ("CFE8CF", "DCE8F5", "2F4A3A"))

book = load_workbook(sys.argv[1])
if "Boats" in book.sheetnames:
    del book["Boats"]
ws = book.create_sheet("Boats")
ws.append(["Boat", "Status", "What it looks like", "Where and when you see it"])
for name, where in HAVE:
    ws.append([name, "in the game", "", where])
for line in (Path(__file__).parent / "boats.txt").read_text().splitlines():
    if line.strip() and not line.startswith("#"):
        _, what, _, where = line.split("|")
        head, _, rest = what.partition(":") if ":" in what[:32] else what.partition(",")
        ws.append([head.strip(), "planned", rest.strip(), where])
for width, letter in zip((44, 13, 76, 60), "ABCD", strict=True):
    ws.column_dimensions[letter].width = width
for row in ws:
    for c in row:
        c.alignment = Alignment(wrap_text=True, vertical="top")
    row[1].fill = GREEN if row[1].value == "in the game" else BLUE
for c in ws[1]:
    c.fill, c.font = HEAD, Font(bold=True, color="FFFFFF")
ws.freeze_panes, ws.auto_filter.ref = "B2", ws.dimensions
book.save(sys.argv[1])
print(ws.max_row - 1, "boats")
