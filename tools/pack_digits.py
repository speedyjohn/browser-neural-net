"""Packs a part of MNIST into public/digits.bin.

The digits come from the npm package "mnist", which holds 10,000 of them as text:

    npm pack mnist && tar xzf mnist-1.1.0.tgz
    python tools/pack_digits.py package/src/digits

The file is one record of 99 bytes per digit: the answer, then 14 x 14 pixels, two in each byte.
"""

import json
import random
import sys
from pathlib import Path

SOURCE_SIDE = 28
SIDE = 14
COUNT = 6000
LEVELS = 15
TARGET = Path(__file__).parent.parent / "public" / "digits.bin"


def shrink(pixels: list[float]) -> list[int]:
    """Averages every 2 x 2 block and rounds it to 16 shades."""
    shades = []
    for y in range(0, SOURCE_SIDE, 2):
        for x in range(0, SOURCE_SIDE, 2):
            corner = y * SOURCE_SIDE + x
            block = (corner, corner + 1, corner + SOURCE_SIDE, corner + SOURCE_SIDE + 1)
            shades.append(round(sum(pixels[index] for index in block) / 4 * LEVELS))
    return shades


def read(folder: Path) -> list[tuple[int, list[int]]]:
    size = SOURCE_SIDE * SOURCE_SIDE
    digits = []
    for answer in range(10):
        pixels = json.loads((folder / f"{answer}.json").read_text())["data"]
        for start in range(0, len(pixels), size):
            digits.append((answer, shrink(pixels[start : start + size])))
    return digits


def pack(answer: int, shades: list[int]) -> bytes:
    pairs = zip(shades[::2], shades[1::2], strict=True)
    return bytes([answer, *(left << 4 | right for left, right in pairs)])


def main() -> None:
    digits = read(Path(sys.argv[1]))
    random.Random(1).shuffle(digits)
    TARGET.write_bytes(b"".join(pack(*digit) for digit in digits[:COUNT]))
    print(f"{COUNT} of {len(digits)} digits in {TARGET}")


if __name__ == "__main__":
    main()
