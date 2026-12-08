#!/usr/bin/env bash
# Build local Word and PowerPoint files from public Markdown and the private roster.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
umask 077
python3 - "$@" <<'PY'
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from xml.etree import ElementTree as ET

source_dir = Path("docs/deliverables/src")
output_dir = source_dir.parent
team_file = Path("docs/private/team.md")
selection = set(sys.argv[1:])
sources = sorted(source_dir.glob("[0-9][0-9]-*.md"))
if selection:
    aliases = {alias for source in sources for alias in (source.stem, source.name, source.name[:2])}
    if unknown := selection - aliases:
        sys.exit("Unknown document selection: " + ", ".join(sorted(unknown)))
    sources = [source for source in sources
               if selection.intersection((source.stem, source.name, source.name[:2]))]
if not sources:
    sys.exit("No document sources found.")
if not team_file.is_file():
    sys.exit("Missing docs/private/team.md. The private roster is required for the local cover pages.")

def rows_from_markdown(text):
    rows = []
    reading = False
    for line in text.splitlines():
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if len(cells) == 4 and cells[1].lower() == "name":
            reading = True
            continue
        if reading and len(cells) == 4 and cells[0].isdigit():
            rows.append(tuple(cells[1:]))
    if not rows or any(not all(row) for row in rows):
        sys.exit("The private roster must have numbered rows with name, matric number and role.")
    return rows

def table(headers, rows):
    def line(cells):
        return "| " + " | ".join(cell.replace("|", r"\|") for cell in cells) + " |"
    return "\n".join([line(headers), line(["---"] * len(headers)), *(line(row) for row in rows)])

def styled(style, body):
    return '::: {custom-style="' + style + '"}\n\n' + body + "\n\n:::"

def word_cover(title, team_table):
    return "\n\n".join([
        styled("Cover Center", "![](public/img/crest.png){width=0.92in}"),
        styled("Cover Institution", "Al-Hikmah University, Ilorin"),
        styled("Cover Center", "Faculty of Computing Engineering and Technology (FCET)"),
        styled("Cover Title", title),
        styled("Cover Subtitle", "Lecture Timetable Management System"),
        styled("Cover Meta", "Group 1  |  December 2026"),
        team_table,
        '```{=openxml}\n<w:p><w:r><w:br w:type="page"/></w:r></w:p>\n```',
    ])

def word_contents(body):
    headings = list(re.finditer(r"^# (\d+)\. (.+)$", body, re.MULTILINE))
    if not headings:
        sys.exit("Each Word source needs numbered top-level headings.")
    contents = "  \n".join(f"[{m[1]}. {m[2]}](#section-{m[1]})" for m in headings)
    body = re.sub(r"^# (\d+)\. (.+)$", r"# \1. \2 {#section-\1}", body, flags=re.MULTILINE)
    return body.replace("{{CONTENTS}}", styled("Contents Title", "Contents") + "\n\n" +
                        styled("Contents Entry", contents))

def keep_table_rows_together(document, scratch):
    local_copy = scratch / "formatted.docx"
    with ZipFile(document) as original, ZipFile(local_copy, "w") as revised:
        for part in original.infolist():
            data = original.read(part)
            if part.filename == "word/document.xml":
                data = re.sub(
                    rb"<w:tr>(<w:trPr>)?",
                    lambda match: (b"<w:tr><w:trPr><w:cantSplit />" +
                                   (b"" if match[1] else b"</w:trPr>")),
                    data,
                )
            revised.writestr(part, data)
    local_copy.replace(document)

drawing = "http://schemas.openxmlformats.org/drawingml/2006/main"
presentation = "http://schemas.openxmlformats.org/presentationml/2006/main"
namespaces = {"a": drawing, "p": presentation}
for prefix, url in {**namespaces, "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}.items():
    ET.register_namespace(prefix, url)

def a(name):
    return f"{{{drawing}}}{name}"

def p(name):
    return f"{{{presentation}}}{name}"

def emu(inches):
    return str(round(inches * 914400))

def position(transform, x, y, width, height):
    transform.find(a("off")).attrib.update(x=emu(x), y=emu(y))
    transform.find(a("ext")).attrib.update(cx=emu(width), cy=emu(height))

def slide_shape(tree, name, x, y, width, height, *, fill=None, text=None,
                size=12, color="182847", bold=False, align="l"):
    shape = ET.SubElement(tree, p("sp"))
    props = ET.SubElement(shape, p("nvSpPr"))
    serial = 1 + max(int(node.get("id")) for node in tree.iter(p("cNvPr")))
    ET.SubElement(props, p("cNvPr"), id=str(serial), name=name)
    ET.SubElement(props, p("cNvSpPr"), txBox="1" if text is not None else "0")
    ET.SubElement(props, p("nvPr"))
    geom = ET.SubElement(shape, p("spPr"))
    transform = ET.SubElement(geom, a("xfrm"))
    ET.SubElement(transform, a("off"))
    ET.SubElement(transform, a("ext"))
    position(transform, x, y, width, height)
    ET.SubElement(ET.SubElement(geom, a("prstGeom"), prst="rect"), a("avLst"))
    if fill:
        ET.SubElement(ET.SubElement(geom, a("solidFill")), a("srgbClr"), val=fill)
    else:
        ET.SubElement(geom, a("noFill"))
    ET.SubElement(ET.SubElement(geom, a("ln")), a("noFill"))
    if text is not None:
        body = ET.SubElement(shape, p("txBody"))
        ET.SubElement(body, a("bodyPr"), lIns="0", tIns="0", rIns="0", bIns="0", wrap="square")
        ET.SubElement(body, a("lstStyle"))
        for line in text.splitlines():
            paragraph = ET.SubElement(body, a("p"))
            ET.SubElement(ET.SubElement(paragraph, a("pPr"), algn=align), a("buNone"))
            run = ET.SubElement(paragraph, a("r"))
            properties = ET.SubElement(run, a("rPr"), lang="en-GB", sz=str(size * 100),
                                       b="1" if bold else "0")
            ET.SubElement(ET.SubElement(properties, a("solidFill")), a("srgbClr"), val=color)
            ET.SubElement(properties, a("latin"), typeface="Calibri")
            ET.SubElement(run, a("t")).text = line

def slide_table(frame, cover):
    table = frame.find(".//a:tbl", namespaces)
    rows = table.findall(a("tr"))
    widths = (2.05, 1.34, 1.48) if cover else None
    size = 1050 if cover else 1520
    row_height = min(4.27 / len(rows), 0.255) if cover else min(3.66 / len(rows), 0.67)
    transform = frame.find(p("xfrm"))
    if cover:
        for column, width in zip(table.findall(".//a:gridCol", namespaces), widths):
            column.set("w", emu(width))
        position(transform, 4.62, 0.51, sum(widths), row_height * len(rows))
        placeholder = frame.find(".//p:ph", namespaces)
        if placeholder is not None:
            frame.find(".//p:nvPr", namespaces).remove(placeholder)
    else:
        transform.find(a("ext")).set("cy", emu(row_height * len(rows)))
    for i, row in enumerate(rows):
        row.set("h", emu(row_height))
        for cell in row.findall(a("tc")):
            props = cell.find(a("tcPr"))
            if props is None:
                props = ET.SubElement(cell, a("tcPr"))
            props.attrib.update(marL=emu(0.065), marR=emu(0.065),
                                marT=emu(0.007), marB=emu(0.007), anchor="ctr")
            fill = "1F6B3A" if i == 0 else ("ECF4EE" if i % 2 == 0 else "FFFFFF")
            ET.SubElement(ET.SubElement(props, a("solidFill")), a("srgbClr"), val=fill)
            for run in cell.findall(".//a:rPr", namespaces):
                run.attrib.update(sz=str(size), b="1" if i == 0 else "0")
                ET.SubElement(ET.SubElement(run, a("solidFill")), a("srgbClr"),
                              val="FFFFFF" if i == 0 else "182847")
                ET.SubElement(run, a("latin"), typeface="Calibri")

def uml_columns(tree):
    # Pandoc uses the reference deck's equal-width placeholders for both columns.
    picture = tree.find(p("pic"))
    if picture is None:
        return
    description = picture.find("./p:nvPicPr/p:cNvPr", namespaces).get("descr", "")
    if not description.startswith("docs/diagrams/uml/png/"):
        return
    transform = picture.find("./p:spPr/a:xfrm", namespaces)
    extent = transform.find(a("ext"))
    ratio = int(extent.get("cx")) / int(extent.get("cy"))
    width = min(5.4, 3.7 * ratio)
    height = width / ratio
    position(transform, 0.5 + (5.4 - width) / 2, 1.19 + (3.7 - height) / 2, width, height)
    copy = tree.find("./p:sp/p:nvSpPr/p:nvPr/p:ph[@idx='2']/../../..", namespaces)
    transform = ET.SubElement(copy.find(p("spPr")), a("xfrm"))
    ET.SubElement(transform, a("off"))
    ET.SubElement(transform, a("ext"))
    position(transform, 6.12, 1.19, 3.38, 3.7)
    for run in copy.findall(".//a:rPr", namespaces):
        run.set("sz", "1750")

def format_slide(data, number, total):
    root = ET.fromstring(data)
    tree = root.find(".//p:spTree", namespaces)
    for frame in tree.findall(p("graphicFrame")):
        slide_table(frame, cover=number == 1)
    uml_columns(tree)
    if number == 1:
        original_title = tree.find(p("sp"))
        title = "".join(t.text or "" for t in original_title.iter(a("t")))
        tree.remove(original_title)
        crest = tree.find(".//p:pic/p:spPr/a:xfrm", namespaces)
        position(crest, 0.53, 0.53, 1.12, 1.0)
        slide_shape(tree, "University", 0.53, 1.70, 3.75, 0.32, text="Al-Hikmah University, Ilorin",
                    size=16, color="1F6B3A", bold=True)
        slide_shape(tree, "Faculty", 0.53, 2.08, 3.75, 0.55,
                    text="Faculty of Computing Engineering and Technology (FCET)", size=14)
        title = title.replace(" Management System", "\nManagement System", 1)
        slide_shape(tree, "Project title", 0.53, 2.78, 4.02, 1.16, text=title, size=27, bold=True)
        slide_shape(tree, "Deck title", 0.53, 4.05, 3.7, 0.34, text="Group 1 Presentation Deck",
                    size=15, color="1F6B3A", bold=True)
        slide_shape(tree, "Date", 0.53, 4.46, 3.7, 0.28, text="December 2026", size=13)
    slide_shape(tree, "Top rule", 0, 0, 10, 0.04, fill="21A466")
    slide_shape(tree, "Footer rule", 0.5, 5.17, 9, 0.012, fill="D5DFDC")
    slide_shape(tree, "Slide number", 7.65, 5.29, 1.85, 0.25, size=10, color="56607A",
                text=f"FCET Group 1  ·  {number:02d} / {total:02d}", align="r")
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)

def format_deck(document, scratch):
    local_copy = scratch / "formatted.pptx"
    slide_path = re.compile(r"ppt/slides/slide(\d+)\.xml")
    with ZipFile(document) as original, ZipFile(local_copy, "w") as revised:
        count = sum(bool(slide_path.fullmatch(part)) for part in original.namelist())
        for part in original.infolist():
            data = original.read(part)
            if match := slide_path.fullmatch(part.filename):
                data = format_slide(data, int(match[1]), count)
            revised.writestr(part, data)
    local_copy.replace(document)


team = rows_from_markdown(team_file.read_text(encoding="utf-8"))
team_table = table(("Name", "Matric no.", "Role"), team)
duties = {
    "Project Manager": "Coordinate milestones and decisions.",
    "Planner": "Maintain scope, schedule, budget and risks.",
    "System Analyst": "Validate rules and requirements.",
    "Designer": "Design screens, diagrams and the prototype.",
    "Programmer": "Build screens, API and database.",
    "Tester": "Run checks and record results.",
    "Deployment": "Prepare the demo and release checks.",
    "Documentation": "Maintain reports, guide and deck.",
}
for source in sources:
    body = source.read_text(encoding="utf-8")
    is_deck = source.name.startswith("07-")
    if is_deck:
        if "{{TEAM_TABLE}}" not in body:
            sys.exit(f"Cover roster marker is missing in {source.name}.")
        body = body.replace("{{TEAM_TABLE}}", team_table)
        extension = "pptx"
    else:
        title_line, _, body = body.partition("\n")
        if not title_line.startswith("% "):
            sys.exit(f"First line must be the document title in {source.name}.")
        if "{{TEAM_TABLE}}" not in body or "{{CONTENTS}}" not in body:
            sys.exit(f"Cover or contents marker is missing in {source.name}.")
        body = body.replace("{{TEAM_TABLE}}", word_cover(title_line[2:], team_table))
        body = word_contents(body)
        extension = "docx"
    if "{{TEAM_ROLES}}" in body or "{{RACI_MATRIX}}" in body:
        members = {}
        for name, matric, role in team:
            members.setdefault(role, []).append(f"{name} ({matric})")
        if "{{TEAM_ROLES}}" in body:
            body = body.replace("{{TEAM_ROLES}}", table(
                ("Project role", "Members (name and matric no.)", "Responsibility"),
                [(role, " / ".join(people), duties[role]) for role, people in members.items()],
            ))
        if "{{RACI_MATRIX}}" in body:
            assignments = [
                ("Project coordination",
                 ("Planner",), ("Project Manager",),
                 ("System Analyst", "Documentation"),
                 ("Designer", "Programmer", "Tester", "Deployment")),
                ("Requirements and operating rules",
                 ("System Analyst",), ("Project Manager",),
                 ("Planner", "Designer", "Programmer", "Tester", "Deployment"),
                 ("Documentation",)),
                ("Interface and system design",
                 ("Designer",), ("Project Manager",),
                 ("System Analyst", "Planner", "Programmer"),
                 ("Tester", "Deployment", "Documentation")),
                ("Application and data build",
                 ("Programmer",), ("Project Manager",),
                 ("Designer", "System Analyst", "Tester", "Deployment"),
                 ("Planner", "Documentation")),
                ("Quality verification",
                 ("Tester",), ("Project Manager",),
                 ("Programmer", "System Analyst", "Designer", "Deployment"),
                 ("Planner", "Documentation")),
                ("Pilot deployment",
                 ("Deployment",), ("Project Manager",),
                 ("Programmer", "Tester", "System Analyst"),
                 ("Planner", "Designer", "Documentation")),
                ("Documents and handover",
                 ("Documentation",), ("Project Manager",),
                 ("Planner", "System Analyst", "Designer", "Programmer",
                  "Tester", "Deployment"),
                 ()),
            ]
            used_roles = {role for row in assignments for group in row[1:] for role in group}
            missing_roles = used_roles - members.keys()
            if missing_roles:
                sys.exit("The private roster is missing RACI roles: " +
                         ", ".join(sorted(missing_roles)))

            def assigned_roles(roles):
                return " / ".join(
                    f"{role} ({len(members[role])} rostered)"
                    for role in roles
                )

            body = body.replace("{{RACI_MATRIX}}", table(
                ("Work package", "Responsible (R)", "Accountable (A)",
                 "Consulted (C)", "Informed (I)"),
                [(work, assigned_roles(responsible), assigned_roles(accountable),
                  assigned_roles(consulted), assigned_roles(informed))
                 for work, responsible, accountable, consulted, informed in assignments],
            ))
    output = output_dir / f"{source.stem}.{extension}"
    with TemporaryDirectory(dir=output_dir, prefix=".build-") as scratch:
        scratch_file = Path(scratch) / output.name
        command = [
            "pandoc", "--from=markdown",
            "--metadata=lang:en-GB", "--resource-path=.",
            f"--reference-doc={source_dir / ('reference.' + extension)}", "-o", str(scratch_file),
        ]
        if is_deck:
            command.append("--slide-level=1")
        subprocess.run(command, input=body, text=True, check=True)
        if is_deck:
            format_deck(scratch_file, Path(scratch))
        else:
            keep_table_rows_together(scratch_file, Path(scratch))
        scratch_file.replace(output)
    print(f"Built {output}")
PY
