"""Import the reading rooms' text editions from local Standard Ebooks EPUBs.

Run from game/ with python3 scripts/build-library.py path/to/editions.
The importer uses the EPUB reading order. It never executes markup, renders
external resources, fetches a title in the client or copies cover artwork.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import xml.etree.ElementTree as ET
from zipfile import ZipFile


SHELF = {
    "washington": "henry-james/washington-square",
    "gatsby": "f-scott-fitzgerald/the-great-gatsby",
    "innocence": "edith-wharton/the-age-of-innocence",
    "time": "h-g-wells/the-time-machine",
    "alice": "lewis-carroll/alices-adventures-in-wonderland/john-tenniel",
    "jekyll": "robert-louis-stevenson/the-strange-case-of-dr-jekyll-and-mr-hyde",
    "holmes": "arthur-conan-doyle/the-adventures-of-sherlock-holmes",
    "douglass": "frederick-douglass/narrative-of-the-life-of-frederick-douglass"
}
OUTPUT = Path(__file__).resolve().parents[1] / 'dist' / 'assets' / 'library'
SKIP = {'titlepage', 'halftitlepage', 'imprint', 'colophon', 'uncopyright',
        'loi', 'frontispiece'}
CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'


def tag(node):
    return node.tag.rsplit('}', 1)[-1]


def inline(node):
    """Flatten inline markup, preserving deliberate line breaks and notes."""
    if tag(node) == 'br':
        return '\x01'
    if tag(node) == 'a':
        link = node.get('href', '')
        if '#noteref-' in link:
            return ''
        if '#note-' in link:
            return ' [' + link.split('#note-')[-1] + ']'
    return (node.text or '') + ''.join(inline(c) + (c.tail or '') for c in node)


def clean(text):
    text = re.sub(r'[\ufeff\u2060\u00ad]', '', text)
    return '\n'.join(' '.join(line.split()) for line in text.split('\x01')).strip()


def blocks(node, quote=False, sub=False):
    """Preserve verse, headlines, lists, quoted letters and tabular rows."""
    name = tag(node)
    if name == 'hr':
        yield ['break', '']
    elif name in ('p', 'h2', 'h3', 'tr', 'cite'):
        if name == 'tr':
            text = '   ·   '.join(clean(inline(c)) for c in node)
        else:
            text = clean(inline(node))
        if text:
            if name.startswith('h') or sub:
                kind = 'subhead'
            elif '\n' in text:
                kind = 'verse'
            elif quote or name == 'tr':
                kind = 'quote'
            else:
                kind = 'paragraph'
            yield [kind, text]
    elif name == 'li':
        parts = list(blocks_from_children(node, True, False))
        if parts and node.get('id', '').startswith('note-'):
            parts[0][1] = '[' + node.get('id')[5:] + '] ' + parts[0][1]
        yield from parts
    else:
        yield from blocks_from_children(node, quote or name == 'blockquote',
                                       sub or name == 'hgroup')


def blocks_from_children(node, quote, sub):
    # A new structural element carrying text must not silently lose it.
    if (node.text or '').strip() or any((c.tail or '').strip() for c in node):
        raise ValueError(f'Unrecognized prose in {tag(node)}')
    for child in node:
        yield from blocks(child, quote, sub)


def extract(chapter):
    root = ET.fromstring(chapter)
    body = root.find('{*}body')
    title = clean(inline(root.find('.//{*}title')))
    parts = list(blocks(body))
    if not parts:
        raise ValueError('No content in ' + title)
    # A title page for a part is itself an entry in some spines.
    # Avoid a repeated chapter number or a repeated subtitle in the reader.
    while parts and parts[0][0] == 'subhead' and parts[0][1] in title.split(': '):
        parts.pop(0)
    return {'title': title, 'blocks': parts}


def edition(folder, key, slug):
    path = folder / (key + '.epub')
    if not path.exists():
        path = folder / (slug.replace('/', '_') + '.epub')
    with ZipFile(path) as epub:
        opf = next(n for n in epub.namelist() if n.endswith('.opf'))
        package = ET.fromstring(epub.read(opf))
        base = posixpath.dirname(opf)

        def metadata(field):
            return clean(inline(package.find('.//{*}' + field)))

        source = 'https://standardebooks.org/ebooks/' + slug
        rights = metadata('rights')
        if source != metadata('identifier') or CC0 not in rights or 'United States public domain' not in rights:
            raise ValueError(f'Review edition and rights before importing {key}')
        items = {x.get('id'): x.get('href') for x in package.findall('.//{*}item')}
        chapters = []
        for item in package.findall('.//{*}itemref'):
            filename = posixpath.normpath(posixpath.join(base, items[item.get('idref')]))
            if PurePosixPath(filename).stem in SKIP:
                continue
            if not filename.endswith('.xhtml') or epub.getinfo(filename).file_size > 2_000_000:
                raise ValueError('Unexpected chapter ' + filename)
            chapter = extract(epub.read(filename))
            # Give a part heading its own place on the following page.
            if chapters and not chapters[-1]['blocks']:
                chapter['part'] = chapters.pop()['title']
            chapters.append(chapter)
    info = {
        'id': key, 'title': metadata('title'), 'author': metadata('creator'),
        'language': metadata('language'), 'source': source,
        'sourceSha256': sha256(path.read_bytes()).hexdigest(),
        'revision': next(x.text for x in package.findall('.//{*}meta')
                         if x.get('property') == 'dcterms:modified'),
        'chapters': len(chapters),
        'words': sum(len(text.split()) for ch in chapters for _, text in ch['blocks'])
    }
    if not chapters or any(not ch['blocks'] for ch in chapters):
        raise ValueError('Missing body in ' + key)
    data = json.dumps({'id': key, 'chapters': chapters},
                      ensure_ascii=False, separators=(',', ':')) + '\n'
    info['sha256'] = sha256(data.encode('utf-8')).hexdigest()
    return info, data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('editions', type=Path, help='directory of the eight local EPUB files')
    args = parser.parse_args()
    books = [edition(args.editions, key, slug) for key, slug in SHELF.items()]
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for info, data in books:
        print(info['id'], info['chapters'], info['words'])
        (OUTPUT / (info['id'] + '.json')).write_bytes(data.encode('utf-8'))
    catalog = {'publisher': 'Standard Ebooks', 'dedication': CC0,
               'editions': [info for info, _ in books]}
    (OUTPUT / 'catalog.json').write_bytes((json.dumps(catalog, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))


if __name__ == '__main__':
    main()
