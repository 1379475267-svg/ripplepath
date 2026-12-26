"""Pack the local project into one offline HTML. Python stdlib only."""
from pathlib import Path
from base64 import b64encode
from hashlib import sha256
import re

ROOT=Path(__file__).resolve().parents[1]
def read(name):
    return (ROOT/name).read_text(encoding='utf-8')
def enc(b):
    return b64encode(b).decode('ascii')
scripts=[]
def inline(m):
    code=read(m.group(1))
    assert "</script" not in code.lower()
    scripts.append("'sha256-"+enc(sha256(code.encode('utf-8')).digest())+"'")
    return "<script>"+code+"</script>"

def build():
    scripts.clear()
    html=read('index.html')
    html=re.sub(r'<script src="(src/\w+\.js)"></script>',inline,html)
    html=html.replace('<link rel="stylesheet" href="src/style.css">','<style>'+read('src/style.css')+'</style>')
    html=html.replace('src/mark.svg','data:image/svg+xml;base64,'+enc(read('src/mark.svg').encode()))
    policy="default-src 'none'; script-src "+' '.join(scripts)+"; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"
    html=re.sub(r'(?<=Content-Security-Policy" content=")[^"]+',lambda _:policy,html)
    assert 'src="src/' not in html and len(scripts)==6
    dest=ROOT/'涟途.html'
    dest.write_text(html,encoding='utf-8',newline='\n')
    print(dest.name, dest.stat().st_size, 'bytes')
if __name__=='__main__':
    build()
