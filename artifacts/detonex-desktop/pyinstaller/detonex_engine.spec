# -*- mode: python ; coding: utf-8 -*-
# PyInstaller spec for the Detonex ballistics engine.
#
# Build from repository root:
#   cd services/ballistics-engine
#   pip install pyinstaller
#   pyinstaller ../../artifacts/detonex-desktop/pyinstaller/detonex_engine.spec
#
# Output: services/ballistics-engine/dist/detonex-engine.exe  (Windows)
#         services/ballistics-engine/dist/detonex-engine       (Linux/Mac)
#
# This bundle is then copied into artifacts/detonex-desktop/resources/engine/
# before electron-builder runs.

import sys
import os

block_cipher = None

# ── Engine source ──────────────────────────────────────────────────────────────
engine_root = os.path.abspath(os.path.join(os.path.dirname(SPEC), '..', '..', '..', 'services', 'ballistics-engine'))

a = Analysis(
    [os.path.join(engine_root, 'app', 'main.py')],
    pathex=[engine_root],
    binaries=[],
    datas=[
        # Include Alembic migrations so the engine can init the SQLite DB on first run
        (os.path.join(engine_root, 'migrations'), 'migrations'),
        # Thermochemical data files (if any)
        (os.path.join(engine_root, 'data'), 'data') if os.path.isdir(os.path.join(engine_root, 'data')) else ('', '.'),
    ],
    hiddenimports=[
        'uvicorn.logging',
        'uvicorn.loops',
        'uvicorn.loops.auto',
        'uvicorn.protocols',
        'uvicorn.protocols.http',
        'uvicorn.protocols.http.auto',
        'uvicorn.protocols.websockets',
        'uvicorn.protocols.websockets.auto',
        'uvicorn.lifespan',
        'uvicorn.lifespan.on',
        'uvicorn.main',
        'sqlalchemy.dialects.sqlite',
        'aiosqlite',
        'rocketcea',
        'sklearn',
        'sklearn.utils._cython_blas',
        'sklearn.neighbors.typedefs',
        'sklearn.neighbors.quad_tree',
        'sklearn.tree._utils',
        'scipy.special._ufuncs_cxx',
        'scipy.linalg.cython_blas',
        'scipy.linalg.cython_lapack',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'psycopg',         # no PostgreSQL in desktop build
        'psycopg2',
        'asyncpg',
        'tkinter',
        'test',
        'unittest',
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='detonex-engine',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,   # No console window in production
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=os.path.join(engine_root, '..', '..', 'artifacts', 'detonex-desktop', 'build', 'icon.ico'),
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='detonex-engine',
)
