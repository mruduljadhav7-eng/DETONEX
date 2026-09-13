#!/usr/bin/env python3
"""Stdlib-only installed-file audit for Python 3.11+; never imports targets.

Usage: python -I -B scripts/ci/audit-native-provenance.py --metadata-only
       python -I -B scripts/ci/audit-native-provenance.py --self-test

Reports go ONLY to stdout. Output-directory arguments are intentionally unsupported.
Exit 0: complete metadata evidence without known integrity errors or conflicts.
Exit 1: ownership ambiguity/conflicts. Exit 2: missing, malformed, incomplete,
unreadable or unverifiable required evidence (takes precedence over exit 1).
All monitored packages are required, except that either RDKit provider suffices.
Compiler provenance can remain explicitly unknown without making metadata invalid.
No exit code certifies scientific equivalence, native execution or importability.

Discovery covers filesystem dist-info/egg-info on the supplied search path.
Archive/custom-importer installations are unsupported and fail closed. Files
outside their recording installation directory and symlinks are never hashed.
No package manager, subprocess, application import, database or library loader
is used. Self-tests operate exclusively on temporary fake installations.
"""

import argparse
import base64
import binascii
import copy
import csv
import hashlib
import importlib.metadata as metadata
import io
import json
import os
import platform
import re
import stat
import struct
import sys
import sysconfig
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


MONITORED = ('rdkit', 'rdkit-pypi', 'rocketcea', 'numpy', 'scipy',
             'scikit-learn', 'pandas', 'pydantic', 'pydantic-core')
PROVIDERS = ('rdkit', 'rdkit-pypi')
METADATA_FILES = ('METADATA', 'RECORD', 'WHEEL', 'INSTALLER', 'direct_url.json')
UNKNOWN = 'unavailable'


def canonical(value):
    if not isinstance(value, str) or not re.fullmatch(
            r'[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?', value):
        raise ValueError('invalid distribution name')
    return re.sub(r'[-_.]+', '-', value).lower()


def observed(value):
    if not isinstance(value, str) or value.strip().lower() in {
            '', 'none', 'null', 'unknown', 'unavailable', 'unverified'}:
        return UNKNOWN
    return value.strip()


def runtime_identity():
    return {
        'executable': observed(sys.executable), 'version': observed(sys.version),
        'implementation': observed(platform.python_implementation()),
        'cache_tag': observed(sys.implementation.cache_tag),
        'soabi': observed(sysconfig.get_config_var('SOABI')),
        'extension_suffix': observed(sysconfig.get_config_var('EXT_SUFFIX')),
        'sys_platform': observed(sys.platform), 'platform': observed(platform.platform()),
        'machine': observed(platform.machine()), 'pointer_bits': struct.calcsize('P') * 8,
        'sys_path': list(sys.path), 'prefix': observed(sys.prefix),
        'base_prefix': observed(sys.base_prefix),
    }


def native(path):
    return bool(re.search(
        r'(?:\.so(?:\.[0-9]+)*|\.(?:pyd|dll|dylib|a|lib))$',
        str(path),
        re.IGNORECASE,
    ))


def file_kind(path):
    if native(path):
        return 'native'
    if str(path).lower().endswith(('.py', '.pyi', '.pyc')):
        return 'python'
    return 'data_or_resource'


def lexical(path):
    return Path(os.path.abspath(path))


def link_in_path(path, root):
    """Do not follow file/directory links, including Windows junctions."""
    path, root = lexical(path), lexical(root)
    if not path.is_relative_to(root):
        return 'outside_install_location'
    for component in reversed((path, *path.parents)):
        try:
            info = component.lstat()
        except FileNotFoundError:
            continue
        if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & 0x400:
            return str(component)
    return ''


def hash_spec(value):
    if value == '':
        return None
    match = re.fullmatch(r'(sha256|sha384|sha512)=([A-Za-z0-9_-]+)', value)
    if not match:
        raise ValueError('invalid/unsupported RECORD hash syntax (requires SHA-256 or stronger)')
    algorithm, encoded = match.groups()
    try:
        digest = base64.b64decode(encoded + '=' * (-len(encoded) % 4), altchars=b'-_', validate=True)
    except (ValueError, binascii.Error) as exc:
        raise ValueError('invalid RECORD hash encoding') from exc
    if (len(digest) != hashlib.new(algorithm).digest_size or
            base64.urlsafe_b64encode(digest).decode().rstrip('=') != encoded):
        raise ValueError('invalid RECORD hash length/encoding')
    return algorithm, digest.hex()


def inspect_file(path, root):
    """Hash ordinary files only. Return explicit evidence for unsafe/missing files."""
    path = lexical(path)
    result = {'path': str(path), 'resolved_path': str(path), 'exists': False,
              'size': None, 'sha256': UNKNOWN, 'status': 'unverifiable', 'symlink': '',
              'digests': {}}
    try:
        blocked = link_in_path(path, root)
        if blocked:
            result['symlink'] = blocked if blocked != 'outside_install_location' else ''
            result['reason'] = blocked
            result['exists'] = blocked == str(path)
            return result
        result['resolved_path'] = str(path.resolve())
        before = path.lstat()
        result['exists'] = True
        if not stat.S_ISREG(before.st_mode):
            result['reason'] = 'not a regular file'
            return result
        hashes = {name: hashlib.new(name) for name in ('sha256', 'sha384', 'sha512')}
        with path.open('rb') as handle:
            opened = os.fstat(handle.fileno())
            if (opened.st_ino, opened.st_dev) != (before.st_ino, before.st_dev):
                raise OSError('file changed before reading')
            for chunk in iter(lambda: handle.read(1024 * 1024), b''):
                for value in hashes.values():
                    value.update(chunk)
        after = path.lstat()
        if (before.st_size, before.st_mtime_ns, before.st_ino) != (
                after.st_size, after.st_mtime_ns, after.st_ino):
            raise OSError('file changed during reading')
        result.update(size=before.st_size, status='observed',
                      sha256=hashes['sha256'].hexdigest(),
                      digests={name: value.hexdigest() for name, value in hashes.items()})
    except FileNotFoundError:
        result.update(status='missing', reason='file missing')
    except (OSError, RuntimeError) as exc:
        result['reason'] = str(exc)
    return result


def read_text(path, root):
    blocked = link_in_path(path, root)
    if blocked:
        raise ValueError('metadata path blocked: ' + blocked)
    return path.read_text(encoding='utf-8')


def read_record(path, root, owner):
    rows, seen = [], set()
    content = read_text(path, root)
    if not content.strip():
        raise ValueError('empty RECORD')
    for number, row in enumerate(csv.reader(io.StringIO(content), strict=True), 1):
        if len(row) != 3 or not row[0] or '\x00' in row[0] or '\\' in row[0]:
            raise ValueError(f'RECORD row {number}: expected relative POSIX path, hash, size')
        entry = Path(row[0])
        if entry.is_absolute() or re.match(r'^[A-Za-z]:', row[0]):
            raise ValueError(f'RECORD row {number}: absolute path')
        logical = lexical(root / entry)
        resolved = str(logical if link_in_path(logical, root) else logical.resolve())
        if resolved in seen:
            raise ValueError(f'RECORD row {number}: duplicate resolved path {resolved}')
        seen.add(resolved)
        hash_spec(row[1])
        if row[2] and not re.fullmatch(r'[0-9]+', row[2]):
            raise ValueError(f'RECORD row {number}: invalid size')
        rows.append({'path': str(logical), 'resolved_path': resolved,
                     'recorded_path': row[0], 'recorded_hash': row[1],
                     'recorded_size': int(row[2]) if row[2] else None,
                     'distribution': owner, 'root': str(root)})
    return rows


def inventory(roots, errors):
    distributions, records, seen_paths = [], [], set()
    for root in roots:
        root = lexical(root)
        if not root.exists():
            continue  # CPython commonly lists a nonexistent standard-library zip.
        if not root.is_dir():
            errors.append(f'discovery.{root}: archive/custom path unsupported')
            continue
        try:
            candidates = sorted((*root.glob('*.dist-info'), *root.glob('*.egg-info')))
            for directory in candidates:
                key = str(directory if link_in_path(directory, root) else directory.resolve())
                if key in seen_paths:
                    continue
                seen_paths.add(key)
                try:
                    content = read_text(directory / 'METADATA', root)
                    # PathDistribution parses stdlib metadata, never executes package code.
                    message = metadata.PathDistribution(directory).metadata
                    if not content.strip() or message.defects:
                        raise ValueError('empty/malformed METADATA')
                    if len(message.get_all('Name', [])) != 1 or len(message.get_all('Version', [])) != 1:
                        raise ValueError('METADATA requires one Name and one Version')
                    name, version = message['Name'], message['Version']
                    normalized = canonical(name)
                    if not re.fullmatch(r'[0-9][A-Za-z0-9.!+_-]*(?:\.[A-Za-z0-9!+_-]+)*', version):
                        raise ValueError('invalid Version metadata')
                    owner = normalized + '@' + key
                    rows = read_record(directory / 'RECORD', root, owner)
                    records.extend(rows)
                    if normalized not in MONITORED:
                        continue
                    files = {}
                    for filename in METADATA_FILES:
                        path = directory / filename
                        status = 'present' if path.is_file() else 'missing'
                        if link_in_path(path, root):
                            status = 'unverifiable'
                        files[filename] = {'path': str(path), 'status': status}
                        if filename != 'direct_url.json' and status != 'present':
                            errors.append(f'{path}: required metadata {status}')
                    wheel = metadata.PathDistribution(directory).read_text('WHEEL') if files['WHEEL']['status'] == 'present' else ''
                    if files['WHEEL']['status'] == 'present' and not re.search(
        r'^Wheel-Version:\s*\d+\.\d+\s*$',
        wheel or '',
        re.MULTILINE):
                        errors.append(f'{directory}/WHEEL: missing/malformed Wheel-Version')
                    if files['INSTALLER']['status'] == 'present' and not read_text(directory / 'INSTALLER', root).strip():
                        errors.append(f'{directory}/INSTALLER: empty metadata')
                    if files['direct_url.json']['status'] == 'present':
                        direct = json.loads(read_text(directory / 'direct_url.json', root))
                        if not isinstance(direct, dict) or not isinstance(direct.get('url'), str):
                            raise ValueError('malformed direct_url.json')
                    distributions.append({'id': owner, 'name': name, 'canonical_name': normalized,
                                          'version': version, 'install_location': str(root),
                                          'dist_info_location': str(directory), 'metadata_files': files,
                                          'wheel_generator': next((line.partition(':')[2].strip() for line in (wheel or '').splitlines() if line.startswith('Generator:')), UNKNOWN),
                                          'recorded_files': rows})
                except (OSError, ValueError, csv.Error, RuntimeError, KeyError) as exc:
                    errors.append(f'{directory}: {exc}')
        except OSError as exc:
            errors.append(f'discovery.{root}: {exc}')
    for name in MONITORED:
        if sum(item['canonical_name'] == name for item in distributions) > 1:
            errors.append(f'distributions.{name}: duplicate distribution metadata')
    return distributions, records


def classification(actual, claims):
    if actual['status'] == 'missing':
        return 'missing'
    if actual['status'] != 'observed' or any(not row['recorded_hash'] for row in claims):
        return 'unverifiable'
    matches = set()
    for row in claims:
        algorithm, expected = hash_spec(row['recorded_hash'])
        if actual['digests'][algorithm] == expected:
            matches.add(row['distribution'].partition('@')[0])
    return ('both' if set(PROVIDERS) <= matches else
            'rdkit only' if 'rdkit' in matches else
            'rdkit-pypi only' if 'rdkit-pypi' in matches else 'neither')


def build_report(roots, identity, required=MONITORED):
    errors, conflicts = [], []
    safe_roots = []
    for root in roots:
        try:
            blocked = link_in_path(root, root)
            if blocked:
                errors.append(f'discovery.{root}: symlink/reparse point not followed: {blocked}')
            else:
                safe_roots.append(root)
        except OSError as exc:
            errors.append(f'discovery.{root}: {exc}')
    distributions, all_records = inventory(safe_roots, errors)
    present = {item['canonical_name'] for item in distributions}
    for name in required:
        if name in PROVIDERS:
            if not present.intersection(PROVIDERS) and 'required RDKit provider missing' not in errors:
                errors.append('required RDKit provider missing')
        elif name not in present:
            errors.append(f'distributions.{name}: required package missing')
    claims, cache = {}, {}
    for row in all_records:
        claims.setdefault(row['resolved_path'], []).append(row)

    def artifact(row):
        key = row['path']
        if key not in cache:
            item = inspect_file(key, row['root'])
            item['recording_distributions'] = sorted({r['distribution'] for r in claims.get(row['resolved_path'], [])})
            item['multiple_recorders'] = len(item['recording_distributions']) > 1
            cache[key] = item
            if item['status'] != 'observed':
                errors.append(f'files.{key}: {item["status"]}: {item.get("reason", UNKNOWN)}')
        return copy.deepcopy(cache[key])

    provider_records = {name: [row for dist in distributions if dist['canonical_name'] == name for row in dist['recorded_files']] for name in PROVIDERS}
    provider_sets = {name: sorted({row['resolved_path'] for row in rows}) for name, rows in provider_records.items()}
    overlap = sorted(set(provider_sets['rdkit']) & set(provider_sets['rdkit-pypi']))
    if set(PROVIDERS) <= present:
        conflicts.append('rdkit and rdkit-pypi both expose rdkit; installer order and unique ownership unverified')
    overlapping = []
    for path in overlap:
        rows = [r for name in PROVIDERS for r in provider_records[name] if r['resolved_path'] == path]
        item = artifact(rows[0])
        # A symlink in either provider claim makes attribution unverifiable.
        if any(link_in_path(r['path'], r['root']) for r in rows):
            item['status'] = 'unverifiable'
        item['claims'] = rows
        item['classification'] = classification(item, rows)
        if item['classification'] in ('neither', 'unverifiable'):
            errors.append(f'rdkit.overlap.{path}: {item["classification"]}')
        overlapping.append(item)
    native_files, rocket_files = {}, []
    for dist in distributions:
        for row in dist['recorded_files']:
            if native(row['path']) or dist['canonical_name'] == 'rocketcea':
                item = artifact(row)
                item['kind'] = file_kind(row['path'])
                # RECORD itself is legitimately unhashed; all payloads need evidence.
                spec = hash_spec(row['recorded_hash'])
                metadata_record = row['path'] == dist['metadata_files']['RECORD']['path']
                if item['status'] == 'observed' and not metadata_record:
                    if not spec:
                        errors.append(f'files.{row["path"]}: missing recorded hash')
                    elif item['digests'][spec[0]] != spec[1]:
                        conflicts.append(f'files.{row["path"]}: actual hash differs from {dist["id"]}')
                    if row['recorded_size'] is not None and row['recorded_size'] != item['size']:
                        conflicts.append(f'files.{row["path"]}: RECORD size mismatch')
                if native(row['path']):
                    native_files[row['path']] = item
                if dist['canonical_name'] == 'rocketcea':
                    item['recorded_hash'] = row['recorded_hash']
                    rocket_files.append(item)
    namespace_candidates, unrecorded, links = [], [], []
    for root in dict.fromkeys(str(lexical(r)) for r in safe_roots):
        base = Path(root)
        if not base.is_dir():
            continue
        try:
            candidates = sorted(
                p for p in base.iterdir()
                if p.name == 'rdkit'
                or p.name == 'rdkit.py'
                or p.name.lower().startswith(('rdkit.libs', 'rdkit_pypi.libs', 'rdkit-pypi.libs'))
            )

            for directory in candidates:
                namespace_candidates.append(str(directory))
                blocked = link_in_path(directory, base)

                if blocked:
                    links.append({
                        'path': str(directory),
                        'link_component': blocked,
                        'status': 'not_followed',
                    })
                    errors.append(
                        f'rdkit.namespace.{directory}: symlink/reparse point not followed'
                    )
                    continue

                def visit(path):
                    blocked_file = link_in_path(path, base)

                    if blocked_file:
                        links.append({
                            'path': str(path),
                            'link_component': blocked_file,
                            'status': 'not_followed',
                        })
                        errors.append(
                            f'rdkit.namespace.{path}: symlink/reparse point not followed'
                        )

                    elif str(path.resolve()) not in claims:
                        item = inspect_file(path, base)
                        unrecorded.append(item)

                        if item['status'] != 'observed':
                            errors.append(
                                f'rdkit.namespace.{path}: {item["status"]}'
                            )

                        conflicts.append(
                            f'rdkit.namespace.{path}: unrecorded file '
                            '(including caches; no ownership inferred)'
                        )

                if directory.is_file():
                    visit(directory)
                else:
                    def walk_error(exc):
                        errors.append(f'rdkit.namespace: {exc}')

                    for folder, dirs, files in os.walk(
                        directory,
                        followlinks=False,
                        onerror=walk_error,
                    ):
                        for name in list(dirs):
                            child = Path(folder) / name
                            if link_in_path(child, base):
                                visit(child)
                                dirs.remove(name)

                        for name in files:
                            visit(Path(folder) / name)

        except (OSError, RuntimeError) as exc:
            errors.append(f'rdkit.namespace.{base}: {exc}')
    for item in cache.values():
        if item['symlink']:
            links.append({'path': item['path'], 'link_component': item['symlink'], 'status': 'not_followed'})
    provenance_missing = [key for key, value in identity.items() if value == UNKNOWN and key != 'soabi']
    for key in provenance_missing:
        errors.append(f'interpreter.{key}: unavailable/unverified')
    report = {
        'schema_version': 1, 'mode': 'metadata-only',
        'interpreter': identity,
        'metadata_collection': {'status': 'collected', 'discovery': 'filesystem metadata only',
                                'search_roots': [str(r) for r in roots],
                                'claim_scope': 'all discovered RECORDs; no custom importers or archives',
                                'complete': not errors},
        'environment_provenance': {'status': 'incomplete' if provenance_missing else 'recorded',
                                   'scientific_reference': False},
        'distributions': distributions,
        'rdkit': {'providers': sorted(present.intersection(PROVIDERS)),
                  'status': 'ambiguous' if set(PROVIDERS) <= present or unrecorded else 'characterized' if present.intersection(PROVIDERS) else 'unavailable',
                  'recorded_file_sets': provider_sets, 'overlapping_files': overlapping,
                  'namespace_candidates': namespace_candidates,
                  'origin_status': 'filesystem candidates only; no import performed; custom hooks unverified',
                  'unrecorded_files': unrecorded, 'symlinks': links,
                  'installer_order': 'unknown'},
        'native_artifacts': list(native_files.values()),
        'rocketcea': {'status': 'recorded' if 'rocketcea' in present else 'unavailable',
                      'files': rocket_files, 'compiler_provenance': 'unknown',
                      'build_provenance': 'unknown'},
        'native_build_provenance': {'status': 'unknown',
                                    'reason': 'WHEEL generator and artifact hashes do not prove compiler/linker provenance'},
        'scientific_validation': {'execution': 'not_run', 'equivalence': 'unverified',
                                  'native_libraries_loaded': False},
        'integrity': {'errors': sorted(set(errors)), 'conflicts': sorted(set(conflicts)),
                      'status': 'incomplete' if errors else 'conflict' if conflicts else 'complete'},
    }
    contract = validate_report(report)
    if contract:
        report['integrity']['errors'].extend(contract)
        report['integrity']['status'] = 'incomplete'
        report['metadata_collection']['complete'] = False
    return report


def validate_report(report):
    """Validate nested evidence and semantic status; emit exact field paths."""
    text = 'text'
    identity = {key: text for key in ('executable', 'version', 'implementation', 'cache_tag',
                                     'soabi', 'extension_suffix', 'sys_platform', 'platform',
                                     'machine', 'prefix', 'base_prefix')}
    identity.update(pointer_bits=int, sys_path=[str])
    row = {'path': text, 'resolved_path': text, 'recorded_path': text,
           'recorded_hash': str, 'recorded_size': (int, type(None)), 'distribution': text, 'root': text}
    artifact = {'path': text, 'resolved_path': text, 'exists': bool,
                'size': (int, type(None)), 'sha256': text, 'status': text,
                'symlink': str, 'digests': dict}
    recorded_artifact = dict(artifact, recording_distributions=[text], multiple_recorders=bool)
    dist = {'id': text, 'name': text, 'canonical_name': text, 'version': text,
            'install_location': text, 'dist_info_location': text, 'wheel_generator': text,
            'metadata_files': {name: {'path': text, 'status': text} for name in METADATA_FILES},
            'recorded_files': [row]}
    schema = {
        'schema_version': int, 'mode': text, 'interpreter': identity,
        'metadata_collection': {'status': text, 'discovery': text, 'search_roots': [text], 'claim_scope': text, 'complete': bool},
        'environment_provenance': {'status': text, 'scientific_reference': bool},
        'distributions': [dist],
        'rdkit': {'providers': [text], 'status': text, 'recorded_file_sets': {name: [text] for name in PROVIDERS},
                  'overlapping_files': [dict(recorded_artifact, claims=[row], classification=text)],
                  'namespace_candidates': [text], 'origin_status': text, 'unrecorded_files': [artifact],
                  'symlinks': [{'path': text, 'link_component': text, 'status': text}], 'installer_order': text},
        'native_artifacts': [dict(recorded_artifact, kind=text)],
        'rocketcea': {'status': text, 'files': [dict(recorded_artifact, kind=text, recorded_hash=str)],
                      'compiler_provenance': text, 'build_provenance': text},
        'native_build_provenance': {'status': text, 'reason': text},
        'scientific_validation': {'execution': text, 'equivalence': text, 'native_libraries_loaded': bool},
        'integrity': {'errors': [text], 'conflicts': [text], 'status': text},
    }
    errors = []
    def check(value, shape, path):
        if isinstance(shape, dict):
            if not isinstance(value, dict):
                errors.append(path + ': expected object')
                return
            for key, child in shape.items():
                if key not in value:
                    errors.append(path + '.' + key + ': missing')
                else:
                    check(value[key], child, path + '.' + key)
        elif isinstance(shape, list):
            if not isinstance(value, list):
                errors.append(path + ': expected list')
            else:
                for index, child in enumerate(value):
                    check(child, shape[0], f'{path}[{index}]')
        elif shape == text:
            if not isinstance(value, str) or not value.strip():
                errors.append(path + ': expected nonempty text')
        elif type(value) not in (shape if isinstance(shape, tuple) else (shape,)):
            errors.append(path + ': invalid type')
    check(report, schema, 'report')
    if errors:
        return errors
    for key, value in report['interpreter'].items():
        if isinstance(value, str) and observed(value) == UNKNOWN and key != 'soabi':
            errors.append('report.interpreter.' + key + ': unavailable/unverified')
    if report['interpreter']['pointer_bits'] not in (32, 64):
        errors.append('report.interpreter.pointer_bits: unsupported/unverified')
    if not report['interpreter']['sys_path']:
        errors.append('report.interpreter.sys_path: empty')
    for section, expected in (
            ('scientific_validation', {'execution': 'not_run', 'equivalence': 'unverified', 'native_libraries_loaded': False}),
            ('environment_provenance', {'scientific_reference': False})):
        for key, value in expected.items():
            if report[section][key] != value:
                errors.append(f'report.{section}.{key}: forbidden validation claim')
    if set(PROVIDERS) <= set(report['rdkit']['providers']) and report['rdkit']['status'] != 'ambiguous':
        errors.append('report.rdkit.status: duplicate providers require ambiguity')
    for collection in (report['native_artifacts'], report['rocketcea']['files'], report['rdkit']['overlapping_files'], report['rdkit']['unrecorded_files']):
        for item in collection:
            if item['status'] == 'observed' and (not re.fullmatch('[0-9a-f]{64}', item['sha256']) or type(item['size']) is not int or item['size'] < 0 or not item['exists']):
                errors.append(f'report.files.{item["path"]}: incomplete observed evidence')
    expected_status = ('incomplete' if report['integrity']['errors'] else
                       'conflict' if report['integrity']['conflicts'] else 'complete')
    if report['integrity']['status'] != expected_status:
        errors.append('report.integrity.status: inconsistent with evidence')
    if report['metadata_collection']['complete'] != (not report['integrity']['errors']):
        errors.append('report.metadata_collection.complete: inconsistent with evidence')
    if report['metadata_collection']['status'] != 'collected':
        errors.append('report.metadata_collection.status: invalid')
    expected_provenance = ('incomplete' if any(
        isinstance(value, str) and observed(value) == UNKNOWN and key != 'soabi'
        for key, value in report['interpreter'].items()) else 'recorded')
    if report['environment_provenance']['status'] != expected_provenance:
        errors.append('report.environment_provenance.status: inconsistent with evidence')
    return errors


def exit_code(report):
    if validate_report(report) or report['integrity']['errors']:
        return 2
    if report['integrity']['conflicts'] or report['rdkit']['status'] == 'ambiguous':
        return 1
    return 0


def parser():
    result = argparse.ArgumentParser(description=__doc__)
    mode = result.add_mutually_exclusive_group(required=True)
    mode.add_argument('--metadata-only', action='store_true')
    mode.add_argument('--self-test', action='store_true')
    return result


class AuditTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='native-provenance-test-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.identity = {key: 'fake-evidence' for key in ('executable', 'version', 'implementation',
                         'cache_tag', 'soabi', 'extension_suffix', 'sys_platform', 'platform',
                         'machine', 'prefix', 'base_prefix')}
        self.identity.update(pointer_bits=64, sys_path=[str(self.root)])

    def fake(self, name='rdkit', files=None, tag='1.0'):
        directory = self.root / (name.replace('-', '_') + '-' + tag + '.dist-info')
        directory.mkdir()
        (directory / 'METADATA').write_text(f'Metadata-Version: 2.1\nName: {name}\nVersion: {tag}\n', encoding='utf-8')
        (directory / 'WHEEL').write_text('Wheel-Version: 1.0\nGenerator: fake\nTag: py3-none-any\n', encoding='utf-8')
        (directory / 'INSTALLER').write_text('fixture\n', encoding='utf-8')
        rows = []
        for relative, data in (files or {'rdkit/__init__.py': b'# fake package'}).items():
            path = self.root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            digest = base64.urlsafe_b64encode(hashlib.sha256(data).digest()).decode().rstrip('=')
            rows.append((relative, 'sha256=' + digest, str(len(data))))
        for name in ('METADATA', 'WHEEL', 'INSTALLER'):
            path = directory / name
            digest = base64.urlsafe_b64encode(hashlib.sha256(path.read_bytes()).digest()).decode().rstrip('=')
            rows.append((path.relative_to(self.root).as_posix(), 'sha256=' + digest, str(path.stat().st_size)))
        rows.append(((directory / 'RECORD').relative_to(self.root).as_posix(), '', ''))
        with (directory / 'RECORD').open('w', newline='', encoding='utf-8') as handle:
            csv.writer(handle).writerows(rows)
        return directory

    def report(self):
        return build_report([self.root], self.identity, required=('rdkit',))

    def pair(self, first=b'first', second=b'second'):
        self.fake(files={'rdkit/shared.py': first})
        self.fake('rdkit-pypi', {'rdkit/shared.py': second})

    def test_clean_single_provider(self):
        self.fake()
        report = self.report()
        self.assertEqual(exit_code(report), 0, report['integrity'])
        self.assertEqual(report['scientific_validation']['equivalence'], 'unverified')

    def test_two_providers_no_overlap(self):
        self.fake(files={'rdkit/a.py': b'a'})
        self.fake('rdkit-pypi', {'rdkit/b.py': b'b'})
        report = self.report()
        self.assertEqual(report['rdkit']['overlapping_files'], [])
        self.assertEqual(exit_code(report), 1)

    def test_identical_hashes(self):
        self.pair(b'same', b'same')
        report = self.report()
        self.assertEqual(report['rdkit']['overlapping_files'][0]['classification'], 'both')
        self.assertEqual(exit_code(report), 1)

    def test_rdkit_only(self):
        self.pair()
        (self.root / 'rdkit/shared.py').write_bytes(b'first')
        self.assertEqual(self.report()['rdkit']['overlapping_files'][0]['classification'], 'rdkit only')

    def test_rdkit_pypi_only(self):
        self.pair()
        self.assertEqual(self.report()['rdkit']['overlapping_files'][0]['classification'], 'rdkit-pypi only')

    def test_matches_neither(self):
        self.pair()
        (self.root / 'rdkit/shared.py').write_bytes(b'neither')
        report = self.report()
        self.assertEqual(report['rdkit']['overlapping_files'][0]['classification'], 'neither')
        self.assertEqual(exit_code(report), 2)

    def test_missing_overlap(self):
        self.pair()
        (self.root / 'rdkit/shared.py').unlink()
        report = self.report()
        self.assertEqual(report['rdkit']['overlapping_files'][0]['classification'], 'missing')
        self.assertEqual(exit_code(report), 2)

    def test_malformed_record(self):
        directory = self.fake()
        (directory / 'RECORD').write_text('only,two\n', encoding='utf-8')
        self.assertEqual(exit_code(self.report()), 2)

    def test_missing_metadata(self):
        directory = self.fake()
        (directory / 'METADATA').unlink()
        self.assertEqual(exit_code(self.report()), 2)

    def test_missing_record(self):
        directory = self.fake()
        (directory / 'RECORD').unlink()
        self.assertEqual(exit_code(self.report()), 2)

    def test_invalid_hash(self):
        directory = self.fake()
        (directory / 'RECORD').write_text('rdkit/__init__.py,sha256=not-a-digest,1\n', encoding='utf-8')
        self.assertEqual(exit_code(self.report()), 2)

    def test_duplicate_metadata(self):
        self.fake()
        self.fake(tag='2.0')
        report = self.report()
        self.assertTrue(any('duplicate distribution' in error for error in report['integrity']['errors']))
        self.assertEqual(exit_code(report), 2)

    def test_symlink_not_read(self):
        self.fake()
        path = self.root / 'rdkit/__init__.py'
        # Mock only link detection; Windows tests need no symlink privilege.
        with patch(__name__ + '.link_in_path', return_value=str(path)), patch.object(Path, 'open', side_effect=AssertionError('must not read linked target')):
            item = inspect_file(path, self.root)
        self.assertEqual(item['status'], 'unverifiable')
        self.assertEqual(item['symlink'], str(path))

    def test_native_classification(self):
        for filename in ('a.so', 'a.so.1.2', 'a.pyd', 'a.dll', 'a.dylib', 'a.a', 'a.lib'):
            self.assertTrue(native(filename), filename)
        self.assertFalse(native('a.so.py'))
        self.fake(files={'rdkit.libs/fake.so.1': b'not executable'})
        report = self.report()
        self.assertEqual(len(report['native_artifacts']), 1)
        self.assertEqual(exit_code(report), 0, report['integrity'])

    def test_incomplete_nested_report(self):
        self.fake()
        source = self.report()
        for section, field in (('interpreter', 'cache_tag'), ('metadata_collection', 'complete'),
                               ('rdkit', 'recorded_file_sets'), ('rocketcea', 'compiler_provenance'),
                               ('native_build_provenance', 'status'), ('scientific_validation', 'equivalence')):
            report = copy.deepcopy(source)
            del report[section][field]
            self.assertIn(f'report.{section}.{field}: missing', validate_report(report))
            self.assertEqual(exit_code(report), 2)
        del source['distributions'][0]['metadata_files']['METADATA']['path']
        self.assertIn('report.distributions[0].metadata_files.METADATA.path: missing', validate_report(source))

    def test_invalid_output_directory(self):
        # No output directory, valid or invalid, is supported; no files are written.
        with patch('sys.stderr', new=io.StringIO()), self.assertRaises(SystemExit) as caught:
            parser().parse_args(['--metadata-only', '--output-dir', str(self.root)])
        self.assertEqual(caught.exception.code, 2)

    def test_architecture_unavailable(self):
        self.fake()
        self.identity['machine'] = observed('')
        report = self.report()
        self.assertEqual(report['interpreter']['machine'], 'unavailable')
        self.assertEqual(report['environment_provenance']['status'], 'incomplete')
        self.assertEqual(report['metadata_collection']['status'], 'collected')
        self.assertEqual(exit_code(report), 2)

    def test_rocketcea_resources(self):
        self.fake()
        self.fake('rocketcea', {'rocketcea/data.dat': b'fake data', 'rocketcea/native.pyd': b'fake native'})
        report = self.report()
        self.assertEqual(report['rocketcea']['compiler_provenance'], 'unknown')
        self.assertTrue(any(item['kind'] == 'native' for item in report['rocketcea']['files']))
        self.assertEqual(exit_code(report), 0, report['integrity'])

    def test_missing_package(self):
        report = self.report()
        self.assertIn('required RDKit provider missing', report['integrity']['errors'])
        self.assertEqual(exit_code(report), 2)

    def test_unrecorded_file(self):
        self.fake()
        (self.root / 'rdkit/extra.py').write_bytes(b'extra')
        report = self.report()
        self.assertEqual(len(report['rdkit']['unrecorded_files']), 1)
        self.assertEqual(exit_code(report), 1)

    def _assert_linked_ancestor_blocked(self, reparse):
        ancestor = self.root / 'linked-ancestor'
        self.root = ancestor / 'site-packages'
        self.root.mkdir(parents=True)
        self.fake()
        payload = self.root / 'rdkit/__init__.py'

        def fake_lstat(path):
            is_link = path == ancestor
            return type('FixtureStat', (), {
                'st_mode': stat.S_IFLNK if is_link and not reparse else stat.S_IFDIR,
                'st_file_attributes': 0x400 if is_link and reparse else 0,
            })()

        # All ancestry metadata is synthetic, including paths above the fixture.
        # Neither target reads nor hashing may occur through the linked ancestor.
        with patch.object(Path, 'lstat', new=fake_lstat), \
                patch.object(Path, 'open', side_effect=AssertionError('target read')), \
                patch(__name__ + '.hashlib.new', side_effect=AssertionError('target hash')):
            actual = inspect_file(payload, self.root)
            report = self.report()
        self.assertEqual(actual['status'], 'unverifiable')
        self.assertEqual(actual['symlink'], str(ancestor))
        self.assertEqual(actual['sha256'], UNKNOWN)
        self.assertEqual(report['metadata_collection']['status'], 'collected')
        self.assertFalse(report['metadata_collection']['complete'])
        self.assertEqual(report['integrity']['status'], 'incomplete')
        self.assertTrue(any(str(ancestor) in error and 'not followed' in error
                            for error in report['integrity']['errors']))
        self.assertEqual(exit_code(report), 2)

    def test_symlink_ancestor_blocks_installation(self):
        self._assert_linked_ancestor_blocked(reparse=False)

    def test_reparse_ancestor_blocks_installation(self):
        self._assert_linked_ancestor_blocked(reparse=True)

    def test_unrelated_rdkit_directories_excluded(self):
        self.fake()
        for name in ('rdkit_backup', 'rdkit-old', 'rdkit_notes'):
            directory = self.root / name
            directory.mkdir()
            (directory / 'unrelated.py').write_bytes(b'# unrelated fixture')
        report = self.report()
        self.assertEqual(report['rdkit']['namespace_candidates'], [str(self.root / 'rdkit')])
        self.assertEqual(report['rdkit']['unrecorded_files'], [])
        self.assertEqual(exit_code(report), 0, report['integrity'])

    def test_legitimate_rdkit_candidates_retained(self):
        self.fake(files={
            'rdkit/__init__.py': b'# fake package',
            'rdkit.py': b'# fake module',
            'rdkit.libs/native.so': b'fake native',
            'rdkit_pypi.libs/native.so': b'fake native',
            'rdkit-pypi.libs/native.so': b'fake native',
        })
        report = self.report()
        expected = {str(self.root / name) for name in (
            'rdkit', 'rdkit.py', 'rdkit.libs', 'rdkit_pypi.libs', 'rdkit-pypi.libs')}
        self.assertEqual(set(report['rdkit']['namespace_candidates']), expected)
        self.assertEqual(exit_code(report), 0, report['integrity'])

    def test_unjustified_incomplete_metadata_rejected(self):
        self.fake()
        report = self.report()
        report['metadata_collection']['complete'] = False
        self.assertIn('report.metadata_collection.complete: inconsistent with evidence',
                      validate_report(report))
        self.assertEqual(exit_code(report), 2)

    def test_integrity_status_contradictions_rejected(self):
        self.fake()
        source = self.report()
        for errors, conflicts, status in (
                ([], [], 'incomplete'),
                (['fixture missing evidence'], [], 'complete'),
                ([], ['fixture conflict'], 'complete')):
            with self.subTest(errors=errors, conflicts=conflicts, status=status):
                report = copy.deepcopy(source)
                report['integrity'].update(errors=errors, conflicts=conflicts, status=status)
                report['metadata_collection']['complete'] = not errors
                self.assertIn('report.integrity.status: inconsistent with evidence',
                              validate_report(report))
                self.assertEqual(exit_code(report), 2)

    def test_provenance_status_contradictions_rejected(self):
        self.fake()
        source = self.report()
        for machine, status in (('fixture-machine', 'incomplete'), (UNKNOWN, 'recorded')):
            with self.subTest(machine=machine, status=status):
                report = copy.deepcopy(source)
                report['interpreter']['machine'] = machine
                report['environment_provenance']['status'] = status
                self.assertIn('report.environment_provenance.status: inconsistent with evidence',
                              validate_report(report))
                self.assertEqual(exit_code(report), 2)


    def test_outside_installation_not_read(self):
        item = inspect_file(self.root.parent / 'outside', self.root)
        self.assertEqual(item['status'], 'unverifiable')
        self.assertEqual(item['reason'], 'outside_install_location')


def main(argv=None):
    args = parser().parse_args(argv)
    if args.self_test:
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(AuditTests)
        result = unittest.TextTestRunner(verbosity=2).run(suite)
        return 0 if result.wasSuccessful() and not result.skipped else 2
    try:
        report = build_report(sys.path, runtime_identity())
        code = exit_code(report)
        report['exit_code'] = code
    except Exception as exc:
        report = {'schema_version': 1, 'mode': 'metadata-only', 'exit_code': 2,
                  'report_failure': f'{type(exc).__name__}: {exc}',
                  'metadata_collection': {'status': 'incomplete'},
                  'scientific_validation': {'execution': 'not_run', 'equivalence': 'unverified', 'native_libraries_loaded': False}}
        code = 2
    print(json.dumps(report, indent=2, ensure_ascii=True))
    return code


if __name__ == '__main__':
    raise SystemExit(main())
