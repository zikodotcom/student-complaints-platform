from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

root = Path(__file__).resolve().parents[1]
target = root / 'tmp/pdfs/00-design-direction.pdf'
target.parent.mkdir(parents=True, exist_ok=True)
c = canvas.Canvas(str(target), pagesize=(1080, 825))
cream, green, jade = '#F7F7F7', '#203430', '#01A46A'
c.setFillColor(HexColor(cream)); c.rect(0,0,1080,825,fill=1,stroke=0)
c.setFillColor(HexColor(green)); c.rect(0,325,1080,500,fill=1,stroke=0)
c.setStrokeColor(HexColor('#39604C'))
for radius in [130,175,220,265]: c.circle(1000,650,radius,fill=0,stroke=1)
c.setFillColor(HexColor(jade)); c.circle(924,548,15,fill=1,stroke=0)
c.setFillColor(HexColor('#CFDCCD')); c.setFont('Helvetica',12)
c.drawString(64,758,'WEBSITE DIRECTION / 03 - JADE')
c.setFillColor(HexColor('#FFFFFF')); c.setFont('Helvetica-Bold',68)
c.drawString(60,632,'Tawassol')
c.setFont('Helvetica',27); c.drawString(64,580,'A place for every student voice.')
c.setFillColor(HexColor('#D6E0D6')); c.setFont('Helvetica',15)
c.drawString(64,505,'National Student Complaints Platform / Public website')
c.drawString(64,478,'Arabic / French / Amazigh (Tifinagh)')
c.setFillColor(HexColor(jade)); c.roundRect(64,375,251,40,20,fill=1,stroke=0)
c.setFillColor(HexColor('#10251F')); c.setFont('Helvetica-Bold',11)
c.drawString(84,391,'REACT 19 + TYPESCRIPT + VITE')
c.setFont('Helvetica-Bold',18); c.drawString(64,270,'One interface. A flexible visual identity.')
c.setFont('Helvetica',12)
for y,line in [(240,'Public navigation, an open landing page, RTL Arabic and responsive layouts.'),
               (219,'Jade, teal and mint palette, controlled by shared CSS variables.'),
               (198,'Three-step filing, case tracking and a procedural guide support the student journey.')]:
    c.drawString(64,y,line)
for i,(color,name) in enumerate([('#0E474E','Teal'),(jade,'Jade'),('#D3F2E7','Mint')]):
    x=800+i*77
    c.setFillColor(HexColor(color)); c.setStrokeColor(HexColor('#DADFD6'))
    c.roundRect(x,213,51,51,12,fill=1,stroke=1)
    c.setFillColor(HexColor(green)); c.setFont('Helvetica',10); c.drawString(x,195,name)
c.setStrokeColor(HexColor('#D9DED6')); c.line(64,159,1016,159)
c.setFillColor(HexColor('#5B6D60')); c.setFont('Helvetica',11)
for y,line in [(132,'Review prototype using fictional data. Civic initiative; no state endorsement or guaranteed outcome.'),
               (112,'Amazigh copy is provisional and requires native-speaker review. Backend services are not connected.'),
               (75,'Based on the project brief and technical specification; questions follow the supplied interactive HTML.')]:
    c.drawString(64,y,line)
c.save()
print(target)
