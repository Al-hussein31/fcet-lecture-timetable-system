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
    contents = "\n\n".join(f"[{m[1]}. {m[2]}](#section-{m[1]})" for m in headings)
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
    is_deck = source.name.startswith("06-")
    if is_deck:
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
    if "{{TEAM_ROLES}}" in body:
        members = {}
        for name, matric, role in team:
            members.setdefault(role, []).append(f"{name} ({matric})")
        body = body.replace("{{TEAM_ROLES}}", table(
            ("Project role", "Members (name and matric no.)", "Responsibility"),
            [(role, " / ".join(people), duties[role]) for role, people in members.items()],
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
            command.extend(("--slide-level=1", "--toc-depth=1"))
        subprocess.run(command, input=body, text=True, check=True)
        if not is_deck:
            keep_table_rows_together(scratch_file, Path(scratch))
        scratch_file.replace(output)
    print(f"Built {output}")
PY
