"""Build the NYC pilot with its existing username-based accounts.

The default client and server both require verified email. The original
friends host has no mail sender yet. Keep its paired UI, HTTP routes and
database format in this build only. Never mix the two account protocols.
"""

import json
from pathlib import Path
import runpy
import subprocess
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1]
PILOT = 'cdbf0846c085f03930edfaad2e50ee7e0d78fc97'
LOBBY = 'wss://concrete-jungle.159-65-216-109.sslip.io/lobby'


def git(*args):
    return subprocess.check_output(['git', *args], cwd=GAME, text=True)


def original(path):
    return git('show', f'{PILOT}:game/{path}')


def section(text, start, end):
    # Abort the build if an interface shared with the pilot has changed.
    left = text.index(start)
    return text[left:text.index(end, left)]


def sync(block, source, start, end):
    old = section(block, start, end)
    return block.replace(old, section(source, start, end), 1)


def stage_site(web, revision):
    index, style, account = [web / name for name in ('index.html', 'style.css', 'online-account.js')]
    dialogs = ('<dialog id="account-dialog"', '<dialog id="lobby-dialog"')
    form = section(original('dist/index.html'), *dialogs)
    html = index.read_text()
    index.write_text(html.replace(section(html, *dialogs), form[:form.index('</dialog>')+9] + '\n', 1))
    rules = [line for line in original('dist/style.css').splitlines() if line.startswith('#account-')]
    if not rules:
        raise ValueError('Missing pilot account dialog styles')
    style.write_text(style.read_text() + '\n' + '\n'.join(rules) + '\n')
    ui = original('dist/online-account.js')
    ui = ui.replace('return {enter, get profile()', 'return {enter, get open(){return dialog.open;}, get profile()')
    # The current haircut service has a separate price from character rebuilding.
    ui = sync(ui, account.read_text(), '  }, async wear(design', '  }, async logout()')
    account.write_text(ui)
    (web / 'build.json').write_text(json.dumps({'revision': revision, 'edition': 'friends'},
                                              separators=(',', ':')) + '\n')


def stage_server(folder):
    # Use the same dependency closure as the mail-enabled build. Preserve
    # the account-facing code and carry over today's game rules and rewards.
    archive = folder / 'lobby.tar.gz'
    subprocess.run([HERE / 'package.sh', archive], check=True)
    with tarfile.open(archive) as package:
        package.extractall(folder, filter='data')
    server = folder / 'game/lobby/server.mjs'
    accounts = folder / 'game/lobby/accounts.mjs'
    current = accounts.read_text()
    adapter = original('lobby/accounts.mjs')
    adapter = sync(adapter, current, '  const catalog=', '  const db = new DatabaseSync(')
    adapter = sync(adapter, current, "    if (action !== 'save')", 'export function accountRoutes')
    accounts.write_text("import {wearableCatalog} from '../dist/human-catalog.js';\n" + adapter)
    entry = 'if(process.argv[1] && import.meta.url==='
    worker = server.read_text()
    pilot = original('lobby/server.mjs')
    header = worker[:worker.index(entry)].replace("import {accountMailer} from './account-mail.mjs';\n", '')
    server.write_text(header + pilot[pilot.index(entry):])
    with tarfile.open(archive, 'w:gz') as package:
        package.add(folder / 'game', arcname='game')
    return archive


def build():
    revision = git('rev-parse', 'HEAD').strip()
    release = runpy.run_path(GAME / 'steam/build.py')
    out = release['OUT'] / 'friends'
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as scratch:
        folder = Path(scratch)
        app = folder / 'app'
        release['stage_app'](app, LOBBY)
        stage_site(app / 'dist', revision)
        archive = stage_server(folder)
        for file in (app / 'dist/online-account.js', folder / 'game/lobby/accounts.mjs', folder / 'game/lobby/server.mjs'):
            subprocess.run(['node', '--check', file], check=True)
        staged = folder / 'release'
        staged.mkdir()
        (app / 'dist').rename(staged / 'web')
        archive.rename(staged / archive.name)
        target = out / revision[:12]
        release['replace_directory'](staged, target)
        print(target)


if __name__ == '__main__':
    build()
