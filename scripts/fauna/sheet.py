"""The spreadsheet of the animals: sheet.py rows.json wildlife.xlsx  (rows.json comes from scripts/fauna-tally.mjs --json)"""
import json
import sys

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter as col

d = json.load(open(sys.argv[1]))
wb = Workbook()
head = PatternFill("solid", fgColor="2F4A3A")
band = PatternFill("solid", fgColor="E4EBDD")


def sheet(ws, titles, widths, freeze):
    ws.append(titles)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[col(i)].width = w
        c = ws.cell(ws.max_row, i)
        c.fill, c.font = head, Font(bold=True, color="FFFFFF", name="Calibri")
        c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.freeze_panes = freeze


ws = wb.active
ws.title = "Animals"
regions = list(d["regionNames"].items())
titles = ["Group", "Animal", "Latin name", *[n for _, n in regions], "Where it lives", "Home, trees and plants", "How it moves", "What it does, where to look",
          "Awake", "Season", "Together", "In the United States", "As a number", "Per 1,000 people", "Per km² at best", "Share that shows itself", "Noticed from (m)", "Number checked", "Source"]
sheet(ws, titles, [15, 25, 22, *[10] * len(regions), 30, 40, 48, 52, 12, 26, 10, 26, 14, 11, 10, 10, 10, 36, 40], "D2")
ws.row_dimensions[1].height = 48
for r in d["rows"]:
    n = ws.max_row + 1
    N = col(3 + len(regions) + 9)
    ws.append([r["group"].capitalize(), r["name"], r["latin"], *[r["regions"][k] for k, _ in regions], r["land"], r["home"], r["moves"], r["does"], r["active"], r["season"], r["herd"],
               r["total"], r["number"], f'=IF({N}{n}="","",{N}{n}/Notes!$B$3*1000)', r["km2"], r["seen"], r["sight"], r["checked"] or "estimate, not checked", r["source"]])
    for c in ws[n]:
        c.alignment = Alignment(wrap_text=True, vertical="top")
    ws[f"{N}{n}"].number_format = "#,##0"
    ws[f"{col(3 + len(regions) + 10)}{n}"].number_format = "#,##0.00"
    ws[f"{col(3 + len(regions) + 12)}{n}"].number_format = "0%"
    ws.cell(n, 3).font = Font(italic=True, name="Calibri")
    if r["source"]:
        ws.cell(n, len(titles)).hyperlink = r["source"]
last = ws.max_row
ws.auto_filter.ref = f"A1:{col(len(titles))}{last}"
area = f"D2:{col(3 + len(regions))}{last}"
for word, color in (("many", "9CC58A"), ("some", "CFE3BF"), ("few", "EEF4E6")):
    ws.conditional_formatting.add(area, CellIsRule(operator="equal", formula=[f'"{word}"'], fill=PatternFill("solid", bgColor=color)))

ws = wb.create_sheet("What you would see")
sheet(ws, ["Place and time", "Animal", "In sight at one moment, on average"], [46, 40, 22], "A2")
months = "January February March April May June July August September October November December".split()
for s in d["scenes"]:
    for i, (name, n) in enumerate(s["animals"]):
        ws.append([f'{s["title"]}, {months[s["when"]["month"]]}, {s["when"]["hour"]}:00' if not i else "", name, n])
        if not i:
            for c in ws[ws.max_row]:
                c.fill = band

ws = wb.create_sheet("Notes")
for row in (["Anytown wildlife", None], [None, None], ["People in the United States (change it and the column Per 1,000 people follows)", 340000000], [None, None],
            ["Per km² at best: where the animal is most common and the land suits it best. The game lowers it by region, land, season and hour.", None],
            ["Numbers marked 'estimate, not checked' are common knowledge figures. They still need a source.", None],
            ["Made from src/fauna.js and scripts/fauna by node scripts/fauna-tally.mjs. Change those files, not this one.", None]):
    ws.append(row)
ws.column_dimensions["A"].width, ws.column_dimensions["B"].width = 90, 16
ws["A1"].font = Font(bold=True, size=14, name="Calibri")
ws["B3"].number_format, ws["B3"].font = "#,##0", Font(color="0000FF", name="Calibri")
for c in ws["A"]:
    c.alignment = Alignment(wrap_text=True, vertical="top")
wb.save(sys.argv[2])
