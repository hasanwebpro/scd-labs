"""Builds the Word report (front page and prompts).

Run:  python documentation/tools/build_report.py
The prompts are in documentation/prompts/report-prompts.md.
"""
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor, Twips

DOCS = Path(__file__).resolve().parent.parent
OUTPUT = DOCS / "Penu-Report.docx"
FONT = "Times New Roman"
ORANGE, INK, MUTED = "F26A1B", "222222", "7F7F7F"
HEADER_GREY, STRIPE_GREY, BOX_GREY, RULE_GREY = "BFBFBF", "F4F4F4", "EFEFEF", "A6A6A6"
TEXT_WIDTH = 9360  # twips: 6.5 inches

# ---------- page and paragraph helpers ----------

def paint(run, size=None, colour=None, bold=None, italic=None):
    if size:
        run.font.size = Pt(size)
    if colour:
        run.font.color.rgb = RGBColor.from_string(colour)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    return run


def new_document():
    document = Document()
    section = document.sections[0]
    section.page_width, section.page_height = Inches(8.5), Inches(11)
    section.left_margin = section.right_margin = section.top_margin = section.bottom_margin = Inches(1)
    for name, size in (("Normal", 14), ("Caption", 12), ("Heading 1", 22), ("Heading 2", 16),
                       ("Heading 3", 14), ("Table Grid", 13)):
        style = document.styles[name]
        style.font.name, style.font.size = FONT, Pt(size)
        style.font.color.rgb = RGBColor.from_string(INK)
        fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
        for key in list(fonts.attrib):
            del fonts.attrib[key]  # theme fonts would override Times New Roman
        for key in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            fonts.set(qn(key), FONT)
    normal = document.styles["Normal"].paragraph_format
    normal.space_after, normal.line_spacing = Pt(10), 1.15
    for name in ("Heading 2", "Heading 3"):
        heading = document.styles[name].paragraph_format
        heading.space_before, heading.space_after = Pt(16), Pt(8)
    section.different_first_page_header_footer = True
    header = section.header.paragraphs[0]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    paint(header.add_run("Penu   |   Syed Hassan Bukhari   |   23FA-040-SE"), 11, MUTED)
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    field = OxmlElement("w:fldSimple")
    field.set(qn("w:instr"), "PAGE")
    footer._p.append(field)
    return document


def bottom_rule(paragraph, colour, weight):
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    for key, value in (("val", "single"), ("sz", str(weight)), ("space", "6"), ("color", colour)):
        bottom.set(qn(f"w:{key}"), value)
    borders.append(bottom)
    paragraph._p.get_or_add_pPr().insert_element_before(borders, "w:shd", "w:tabs", "w:spacing", "w:ind", "w:jc", "w:rPr")


def heading(document, title):
    """A large orange section number beside the title, underlined in orange."""
    number, _, name = title.partition(". ")
    if not name:
        number, name = "", title
    paragraph = document.add_heading(level=1)
    paragraph.paragraph_format.space_before, paragraph.paragraph_format.space_after = Pt(0), Pt(12)
    if number:
        paint(paragraph.add_run(f"{int(number):02}   "), 32, ORANGE, True)
    paint(paragraph.add_run(name), 22, INK, True)
    bottom_rule(paragraph, ORANGE, 24)


# ---------- tables ----------

def shade(cell, fill):
    mark = OxmlElement("w:shd")
    mark.set(qn("w:val"), "clear")
    mark.set(qn("w:fill"), fill)
    cell._tc.get_or_add_tcPr().append(mark)


def borders(result, **sides):
    """Sets the outline of a table; sides not named are removed."""
    element = OxmlElement("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        edge = OxmlElement(f"w:{side}")
        weight, colour = sides.get(side, (0, "auto"))
        edge.set(qn("w:val"), "single" if weight else "nil")
        edge.set(qn("w:sz"), str(weight))
        edge.set(qn("w:color"), colour)
        element.append(edge)
    result._tbl.tblPr.insert_element_before(element, "w:shd", "w:tblLayout", "w:tblCellMar", "w:tblLook")


def row_rule(row, tag):
    row._tr.get_or_add_trPr().append(OxmlElement(tag))


def set_widths(result, sizes):
    for row in result.rows:
        for cell, size in zip(row.cells, sizes):
            cell.width = Twips(size)
    for column, size in zip(result._tbl.tblGrid, sizes):
        column.set(qn("w:w"), str(size))


def widths(rows):
    """Column widths that follow the length of the text, with a readable minimum."""
    longest = [max(min(len(r[c]), 90) for r in rows) for c in range(len(rows[0]))]
    words = [max(len(w) for r in rows for w in r[c].split() or [""]) for c in range(len(rows[0]))]
    floor = [min(max(w * 135 + 220, 700), 3600) for w in words]
    spare = TEXT_WIDTH - sum(floor)
    if spare < 0:
        return [TEXT_WIDTH * f // sum(floor) for f in floor]
    return [f + spare * n // sum(longest) for f, n in zip(floor, longest)]


def table(document, rows, groups=()):
    """Grey header, striped rows, no vertical lines. Rows listed in `groups` are sub-headings."""
    result = document.add_table(rows=len(rows), cols=len(rows[0]), style="Table Grid")
    result.alignment = WD_TABLE_ALIGNMENT.CENTER
    borders(result, top=(12, INK), bottom=(12, INK), insideH=(4, RULE_GREY))
    for i, row in enumerate(rows):
        row_rule(result.rows[i], "w:cantSplit")
        cells = result.rows[i].cells
        if i in groups:
            cells = [cells[0].merge(cells[-1])]
            row = row[:1]
        for cell, value in zip(cells, row):
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_before = paragraph.paragraph_format.space_after = Pt(4)
            paragraph.paragraph_format.line_spacing = 1.0
            paragraph.add_run(value).bold = i == 0 or i in groups
            if i == 0:
                shade(cell, HEADER_GREY)
            elif i in groups:
                shade(cell, "DCDCDC")
            elif i % 2 == 0:
                shade(cell, STRIPE_GREY)
        if (len(rows) <= 8 and i < len(rows) - 1) or i in groups:
            for cell in cells:
                cell.paragraphs[0].paragraph_format.keep_with_next = True
    row_rule(result.rows[0], "w:tblHeader")
    set_widths(result, widths([r for i, r in enumerate(rows) if i not in groups]))


def prompt_box(document, lines):
    """A prompt on a grey card with an orange edge."""
    box = document.add_table(rows=2, cols=1, style="Table Grid")
    box.alignment = WD_TABLE_ALIGNMENT.CENTER
    borders(box, left=(48, ORANGE))
    head, body = box.cell(0, 0), box.cell(1, 0)
    shade(head, HEADER_GREY)
    shade(body, BOX_GREY)
    title = head.paragraphs[0]
    title.paragraph_format.space_before = title.paragraph_format.space_after = Pt(5)
    title.paragraph_format.left_indent = Pt(6)
    title.paragraph_format.keep_with_next = True
    paint(title.add_run("Prompt"), 15, INK, True)
    row_rule(box.rows[0], "w:tblHeader")
    row_rule(box.rows[1], "w:cantSplit")
    for index, text in enumerate(lines):
        paragraph = body.paragraphs[0] if index == 0 else body.add_paragraph()
        layout = paragraph.paragraph_format
        layout.space_before = layout.space_after = Pt(4)
        layout.line_spacing = 1.05
        layout.left_indent = layout.right_indent = Pt(6)
        paint(paragraph.add_run(text), 14)
    set_widths(box, [TEXT_WIDTH])


def sections():
    """(title, [(subheading or None, [paragraphs])]) for each part of report-prompts.md."""
    result = []
    for block in (DOCS / "prompts/report-prompts.md").read_text(encoding="utf-8").split("\n\n"):
        block = block.strip()
        if block.startswith("# "):
            result.append((block[2:], [(None, [])]))
        elif block.startswith("## "):
            result[-1][1].append((block[3:], []))
        elif block:
            result[-1][1][-1][1].append(block)
    return result


def prompt_pages(document):
    for index, (title, parts) in enumerate(sections()):
        many = len(parts) > 1  # backend and frontend start a fresh page; short sections share one
        heading(document, title)
        layout = document.paragraphs[-1].paragraph_format
        if index == 0 or many:
            layout.page_break_before = True  # a separate break paragraph can leave a blank page
        else:
            layout.space_before = Pt(18)
        for subheading, paragraphs in parts:
            if subheading:
                document.add_heading(subheading, level=2)
            if paragraphs:
                prompt_box(document, paragraphs)


def cover_line(document, text, size, bold=False, before=0):
    paragraph = document.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(before)
    paragraph.paragraph_format.space_after = Pt(4)
    paint(paragraph.add_run(text), size, "000000", bold)


def cover(document):
    logo = document.add_paragraph()
    logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
    logo.paragraph_format.space_before, logo.paragraph_format.space_after = Pt(24), Pt(4)
    logo.paragraph_format.line_spacing = 1.0
    logo.add_run().add_picture(str(DOCS / "assets/uit-logo.png"), width=Inches(1.8))
    cover_line(document, "Lab Project", 28, before=30)
    cover_line(document, "Sir Talha Ahmed", 18)
    cover_line(document, "Department of Computer Science", 20, True)
    cover_line(document, "Fall 2026", 20, True, before=6)
    cover_line(document, "Subject: Software Construction and Development", 18, True, before=4)
    document.add_paragraph()
    rows = [("Roll No", "Name", "Section"), ("23FA-040-SE", "Syed Hassan Bukhari", "A")]
    grid = document.add_table(rows=2, cols=3, style="Table Grid")
    grid.alignment = WD_TABLE_ALIGNMENT.CENTER
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            paragraph = grid.cell(r, c).paragraphs[0]
            paragraph.paragraph_format.space_before = paragraph.paragraph_format.space_after = Pt(5)
            paragraph.add_run(value).bold = True
            if r == 0:
                shade(grid.cell(r, c), "A4C8EB")
    set_widths(grid, (2300, 4300, 2200))


def build():
    document = new_document()
    cover(document)
    document.add_page_break()
    heading(document, "Introduction:")
    document.add_paragraph(
        "This report presents the prompts for building Penu, a clone of the Temu online shop, with React, "
        "Express and MySQL. I started from an earlier version of the project. The prompts run in order, from "
        "the technology stack to the final verification, and the backend and frontend are built one "
        "requirement at a time.").alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    document.add_heading("Contents", level=2)
    rows = [["No.", "Section"]]
    for title, parts in sections():
        number, _, name = title.partition(". ")
        count = sum(1 for subheading, _ in parts if subheading)
        rows.append([f"{int(number):02}", f"{name}, Requirements 1 to {count}" if count else name])
    table(document, rows)
    prompt_pages(document)
    document.save(OUTPUT)
    print(f"report written: {OUTPUT}")


if __name__ == "__main__":
    build()
