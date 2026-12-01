#!/usr/bin/env python3
"""Materialize content owned by systemeduidea, without overwriting local edits.

Normal builds require the source checkout. Release packages opt into --packaged
and verify their receipt instead. No network, generation, or deployment occurs.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[1]


def sha(path):
    with path.open('rb') as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
        return digest.hexdigest()


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def safe(root, name):
    p = PurePosixPath(name)
    if not name or p.is_absolute() or '..' in p.parts or '\\' in name or '.git' in p.parts:
        raise ValueError(f'Invalid content path: {name}')
    target = root / name
    if not target.resolve().is_relative_to(root.resolve()):
        raise ValueError(f'Content path escapes root: {name}')
    return target


def atomic_bytes(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        temporary = Path(stream.name)
        stream.write(data)
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def prepare(root=ROOT, source=None, check=False, packaged=False, require_clean=False):
    config = read(root / 'content-sources.json')
    receipt_path = root / '.content/receipt.json'
    receipt = read(receipt_path) if receipt_path.exists() else {}
    if packaged:
        if not receipt or receipt.get('manifestSha256') != config['manifestSha256']:
            raise ValueError('Missing or incompatible content receipt. Prepare content before packaging.')
        for item in receipt['files']:
            path = safe(root, item['path'])
            if not path.is_file() or sha(path) != item['sha256']:
                raise ValueError(f'Packaged content changed or missing: {item["path"]}')
        print(f'Verified packaged content: {len(receipt["files"])} files')
        return receipt

    source = Path(source or os.environ.get('SYSTEMEDU_IDEA_ROOT') or root.parent / 'systemeduidea').resolve()
    content = source / 'app_content'
    manifest_path = content / 'manifest.json'
    if not manifest_path.is_file():
        raise ValueError('Content source missing. Clone systemeduidea beside systemedu or set '
                         'SYSTEMEDU_IDEA_ROOT. Verified release packages may use SYSTEMEDU_CONTENT_MODE=packaged.')
    manifest = read(manifest_path)
    if manifest.get('schemaVersion') != 1:
        raise ValueError('Unsupported content manifest')
    paths = [item['path'] for item in manifest['files']]
    if len(paths) != len(set(paths)):
        raise ValueError('Duplicate content paths in manifest')
    previous = {item['path']: item['sha256'] for item in receipt.get('files', [])}
    if set(previous) - set(paths):
        raise ValueError('Manifest removes existing content. Review legacy URLs before explicitly retiring files.')
    copies, actual, errors = [], [], []
    for item in manifest['files']:
        name = item['path']
        src, dst = safe(content, name), safe(root, name)
        if not src.is_file():
            errors.append(f'Missing source: {name}')
            continue
        signature = sha(src)
        actual.append({'path': name, 'sha256': signature})
        if require_clean and signature != item['sha256']:
            errors.append(f'Unregistered source change: {name}')
        if dst.is_file():
            existing = sha(dst)
            if existing == signature:
                continue
            if existing != previous.get(name):
                errors.append(f'Local mirror edit preserved: {name}. Reconcile it in systemeduidea first.')
                continue
        if check:
            errors.append(f'Out of sync: {name}')
        else:
            copies.append((src, dst))
    if require_clean and sha(manifest_path) != config['manifestSha256']:
        errors.append('Manifest differs from the application content lock; update content-sources.json after review.')
    if errors:
        raise ValueError('\n'.join(errors))
    # All conflicts are checked before any destination is changed.
    for src, dst in copies:
        atomic_bytes(dst, src.read_bytes())
        dst.chmod(src.stat().st_mode & 0o777)
    revision = subprocess.run(['git', '-C', str(source), 'rev-parse', 'HEAD'], capture_output=True, text=True)
    result = {'schemaVersion': 1, 'sourceRevision': revision.stdout.strip(),
              'manifestSha256': sha(manifest_path), 'files': actual}
    if not check:
        atomic_bytes(receipt_path, (json.dumps(result, indent=2, ensure_ascii=False) + '\n').encode())
    print(f'{"Checked" if check else "Prepared"} content: {len(actual)} files, {len(copies)} copied')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--packaged', action='store_true', default=os.environ.get('SYSTEMEDU_CONTENT_MODE') == 'packaged')
    parser.add_argument('--require-clean', action='store_true')
    args = parser.parse_args()
    try:
        prepare(source=args.source, check=args.check, packaged=args.packaged, require_clean=args.require_clean)
    except (ValueError, OSError) as error:
        parser.exit(1, f'Content preparation failed: {error}\n')
