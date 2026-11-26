"""Generate the game's original tileable timber, limestone, canvas and sand textures."""

from pathlib import Path
import numpy as np
from PIL import Image

rng = np.random.default_rng(1713)
n = 512
y, x = np.mgrid[:n, :n] / n


def noise(nx, ny):
    v = rng.random((ny, nx)) * 2 - 1
    a = x * nx
    b = y * ny
    i = a.astype(int)
    j = b.astype(int)
    u = a - i
    u = u * u * (3 - 2 * u)
    w = b - j
    w = w * w * (3 - 2 * w)
    return (v[j % ny, i % nx] * (1 - u) + v[j % ny, (i + 1) % nx] * u) * (1 - w) + (
        v[(j + 1) % ny, i % nx] * (1 - u) + v[(j + 1) % ny, (i + 1) % nx] * u
    ) * w


grain = noise(6, 21) * 0.029 + noise(3, 6) * 0.037
wood = (
    205
    + noise(4, 34) * 22
    + noise(13, 150) * 9
    - 19 * (np.sin((y + grain) * np.pi * 36) * 0.5 + 0.5) ** 8
    + noise(10, 70) * 7
    + rng.normal(0, 2, (n, n))
)
stone = (
    199
    + noise(6, 7) * 17
    + noise(13, 16) * 16
    + noise(24, 30) * 9
    + noise(70, 80) * 6
    - 18 * np.exp(-np.abs(noise(7, 6) + noise(23, 22) * 0.18) * 19)
)
sand = (
    213
    + noise(8, 8) * 6
    + np.sin((y * 18 + np.sin(x * np.pi * 4) * 0.45) * np.pi * 2) * 2
    + rng.normal(0, 8, (n, n))
)
cloth = (
    214
    + np.sin(x * n * np.pi / 2) * 6
    + np.sin(y * n * np.pi / 2) * 9
    + noise(12, 12) * 7
    + rng.normal(0, 2, (n, n))
)
out = Path(__file__).resolve().parents[1] / "frontend/public/assets"
for name, data in [("wood", wood), ("rock", stone), ("sand", sand), ("cloth", cloth)]:
    Image.fromarray(np.uint8(data.clip(0, 255))).convert("RGB").save(
        out / (name + ".webp"), quality=83
    )
