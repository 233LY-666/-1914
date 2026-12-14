"""Build the offline edition using only the Python standard library."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import argparse
import json

SOURCE_DIR = Path(__file__).resolve().parent


def bundle(source, target, geographic_source=None):
    page = (source / 'index.html').read_text(encoding='utf-8')
    for filename in ['styles.css', 'interface.css', 'onboarding.css', 'war.css', 'tech.css', 'economy.css']:
        page = page.replace(f'<link rel="stylesheet" href="{filename}">',
                            '<style>\n' + (source / filename).read_text(encoding='utf-8') + '\n</style>')
    images = {name: 'data:image/jpeg;base64,' + b64encode((source / f'atlas-{name}.jpg').read_bytes()).decode('ascii')
              for name in ['paris', 'milan']}
    page = page.replace('<!-- ATLAS_ASSETS -->', '<script>window.ATLAS_ASSETS=' + json.dumps(images) + ';</script>')
    # The hillshade travels inside the single file as inert text so it never
    # parses as JS; the map reads it only when the terrain view is opened.
    relief_file = source / 'relief.js'
    relief_block = ''
    if relief_file.exists():
        text = relief_file.read_text(encoding='utf-8-sig').strip()
        text = text.split('=', 1)[1].strip().rstrip(';').strip() if '=' in text else text
        # relief.js stores a quoted JS string; the inline block needs the raw URL.
        if len(text) >= 2 and text[0] == '"' and text[-1] == '"':
            try:
                text = json.loads(text)
            except ValueError:
                text = text[1:-1]
        relief_block = '<script type="text/plain" id="relief-inline">' + text + '</script>'
    page = page.replace('<!-- ATLAS_RELIEF -->', relief_block)
    for filename in ['geography.js', 'borders.js', 'events/events-1914.js', 'events/events-1915.js',
                     'events/events-1916.js', 'events/events-1917.js', 'events/events-1918.js',
                     'simulation.js', 'economy.js', 'civics.js', 'leaders.js', 'templates.js', 'tech.js', 'trade.js', 'war.js', 'map.js', 'app.js']:
        path = geographic_source if filename == 'geography.js' and geographic_source else source / filename
        script = path.read_text(encoding='utf-8-sig').replace('</script', '<\\/script')
        page = page.replace(f'<script src="{filename}"></script>', '<script>\n' + script + '\n</script>')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(page, encoding='utf-8')
    return target


def sources_bundle(source, target):
    files = ['index.html', 'styles.css', 'interface.css', 'onboarding.css', 'war.css', 'tech.css', 'economy.css', 'map.js', 'app.js',
             'geography.js', 'relief.js', 'borders.js', 'simulation.js', 'economy.js', 'tech.js', 'trade.js', 'war.js',
             'events/events-1914.js', 'events/events-1915.js', 'events/events-1916.js',
             'events/events-1917.js', 'events/events-1918.js',
             'validate-events.js', 'test/run.js',
             'atlas-paris.jpg', 'atlas-milan.jpg', 'build.py']
    with ZipFile(target, 'w', ZIP_DEFLATED, compresslevel=7) as archive:
        for filename in files:
            archive.write(source / filename, 'atlas1914/' + filename)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Package the offline historical strategy game.')
    parser.add_argument('--output', type=Path, default=SOURCE_DIR.parent / '纪元1914.html')
    parser.add_argument('--archive', type=Path, help='Also package the editable source directory.')
    parser.add_argument('--geography', type=Path, help='Optional alternate scenario geometry for local previews.')
    args = parser.parse_args()
    output = bundle(SOURCE_DIR, args.output, args.geography)
    print(f'HTML: {output} ({output.stat().st_size:,} bytes)')
    if args.archive:
        sources_bundle(SOURCE_DIR, args.archive)
        print(f'ZIP: {args.archive} ({args.archive.stat().st_size:,} bytes)')
