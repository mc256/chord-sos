"""Rebuild the standalone HTML from the browser project without third-party packages."""
from pathlib import Path
import re

base = Path(__file__).resolve().parents[1]
root = base / 'dist'
html = (root/'index.html').read_text(encoding='utf-8')

def inline_script(match):
    data = (root/match.group(1)).read_text(encoding='utf-8')
    if '</script' in data.lower():
        raise ValueError('Escape closing script tags in ' + match.group(1))
    return '<script>'+data+'</script>'

html = html.replace('<link rel="stylesheet" href="style.css">', '<style>'+(root/'style.css').read_text(encoding='utf-8')+'</style>')
html = re.sub(r'<script src="([^"]+)"></script>', inline_script, html)
html = html.replace('</body>', '<script type="text/plain" id="licenses">'+(root/'NOTICE.txt').read_text(encoding='utf-8')+'</script>\n</body>')
output = base/'offline'/'QinXu.html'
output.parent.mkdir(exist_ok=True)
output.write_text(html, encoding='utf-8')
print(output)
