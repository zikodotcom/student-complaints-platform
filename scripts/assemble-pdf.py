"""Merge browser-exported vector interface pages into the review booklet."""
from pathlib import Path
from pypdf import PdfReader, PdfWriter

root = Path(__file__).resolve().parents[1]
pages = sorted((root / 'tmp/pdfs').glob('*.pdf'))
if not pages:
    raise SystemExit('Run the Vite server and scripts/export-prototype.cjs first.')
writer = PdfWriter()
for file in pages:
    writer.append(PdfReader(file))
writer.add_metadata({
    '/Title': 'Tawassol - Student Complaints Website Prototype',
    '/Subject': 'Arabic, French and Amazigh interface concept; fictional demonstration data',
    '/Author': 'Student Complaints Platform',
})
destination = root / 'output/pdf/tawassol-interface-prototype.pdf'
destination.parent.mkdir(parents=True, exist_ok=True)
with destination.open('wb') as stream:
    writer.write(stream)
print(f'{destination}: {len(writer.pages)} pages')
