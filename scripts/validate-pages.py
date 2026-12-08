from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import re

root = Path(__file__).resolve().parents[1] / 'public'
required = ['index.html', 'app.html', 'signin.html', 'landing.css', 'landing.js',
            'editorial-workspace.css', 'transcribe.worker.js',
            'vendor/voice/ort-wasm-simd-threaded.jsep.wasm', 'data/fhir-example.json']
for name in required:
    assert (root / name).is_file(), f'Missing public asset: {name}'
assert (root / 'vendor/voice/ort-wasm-simd-threaded.jsep.wasm').stat().st_size > 1000000

class CheckLinks(HTMLParser):
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key in ('src', 'href'):
            value = attrs.get(key, '')
            if not value or value.startswith(('#', 'https:', 'http:', 'mailto:', 'tel:', 'data:', 'blob:')):
                continue
            parsed = urlsplit(value)
            assert not parsed.path.startswith('/'), f'Root-relative link in {self.page.name}: {value}'
            if not parsed.path:
                continue
            target = self.page.parent / unquote(parsed.path)
            if parsed.path.endswith('/'):
                target = target / 'index.html'
            assert target.is_file(), f'Missing asset in {self.page.name}: {value}'

for page in root.glob('*.html'):
    parser = CheckLinks()
    parser.page = page
    parser.feed(page.read_text())

for item in root.rglob('*'):
    assert not item.is_symlink(), f'Symlink in public assets: {item}'
    if not item.is_file():
        continue
    assert item.name not in ('.env', 'hosting.json'), f'Private configuration in website: {item}'
    if item.suffix in ('.html', '.js', '.mjs', '.json', '.css', '.txt'):
        text = item.read_text(errors='replace')
        assert '.chatgpt.site' not in text, f'Former hosting dependency in {item.relative_to(root)}'
        assert not re.search(r'\b(?:sk-ant-|sk-proj-)[A-Za-z0-9_-]{12,}', text), f'Unexpected credential in {item}'

assert not (root / 'server').exists()
assert not (root / '.openai').exists()
print('Pages assets, repository-relative routes, speech runtime and former-host checks passed.')
