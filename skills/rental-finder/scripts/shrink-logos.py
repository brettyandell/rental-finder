#!/usr/bin/env python3
"""shrink-logos.py - make tiny copies of logo images for the inline widget.

    python shrink-logos.py <source folder> <output folder> [--width 84] [--height 30] [--colors 8]

Needs Pillow (pip install pillow). For every PNG, JPEG or WebP in the source folder it
flattens the image onto white, trims the margin, fits it inside width x height and
saves an 8-colour PNG, usually 500 to 800 bytes. Point each logo's "inlineFile" in
report.json at the result. build-report.mjs only embeds inline logos of at most 2048 bytes.

The output folder must not be the source folder (every copy is written as <name>.png and
would replace the original), and two source files may not share a name before the dot.
"""
import argparse
import os
import sys

try:
    from PIL import Image, ImageChops
except ImportError:
    sys.exit("Pillow is not installed. Run: pip install pillow  (or skip inline logos; the widget shows company names instead)")


def shrink(path, out_path, max_w, max_h, colors):
    im = Image.open(path).convert("RGBA")
    white = Image.new("RGBA", im.size, (255, 255, 255, 255))
    flat = Image.alpha_composite(white, im).convert("RGB")
    box = ImageChops.difference(flat, Image.new("RGB", flat.size, (255, 255, 255))).getbbox()
    blank = box is None
    if box:
        flat = flat.crop(box)
    scale = min(max_w / flat.width, max_h / flat.height, 1)
    size = (max(1, round(flat.width * scale)), max(1, round(flat.height * scale)))
    small = flat.resize(size, Image.LANCZOS).quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
    small.save(out_path, optimize=True)
    return size, os.path.getsize(out_path), blank


def main():
    parser = argparse.ArgumentParser(description="Make tiny logo copies for the rental-finder inline widget.")
    parser.add_argument("source")
    parser.add_argument("output")
    parser.add_argument("--width", type=int, default=84)
    parser.add_argument("--height", type=int, default=30)
    parser.add_argument("--colors", type=int, default=8)
    args = parser.parse_args()
    if args.width < 1 or args.height < 1:
        parser.error("--width and --height must be at least 1")
    if not 2 <= args.colors <= 256:
        parser.error("--colors must be from 2 to 256")
    if not os.path.isdir(args.source):
        sys.exit(f"Not a folder: {args.source}")
    os.makedirs(args.output, exist_ok=True)
    if os.path.samefile(args.source, args.output):
        sys.exit("Source and output must be different folders, or the originals are overwritten.")
    names = [name for name in sorted(os.listdir(args.source)) if os.path.splitext(name)[1].lower() in (".png", ".jpg", ".jpeg", ".webp")]
    seen = {}
    for name in names:
        stem = os.path.splitext(name)[0].lower()
        if stem in seen:
            sys.exit(f"{seen[stem]} and {name} would both become {os.path.splitext(name)[0]}.png. Rename one of them.")
        seen[stem] = name
    done = 0
    failed = 0
    for name in names:
        stem = os.path.splitext(name)[0]
        try:
            size, nbytes, blank = shrink(os.path.join(args.source, name), os.path.join(args.output, stem + ".png"), args.width, args.height, args.colors)
        except (OSError, ValueError) as error:
            print(f"{name}  skipped, not a readable image: {error}")
            failed += 1
            continue
        flag = "" if nbytes <= 2048 else "  <-- over 2048 bytes, lower --width or --colors"
        if blank:
            flag += "  <-- blank on white: a white or transparent logo needs a darker version"
        print(f"{stem}.png  {size[0]}x{size[1]}  {nbytes} bytes{flag}")
        done += 1
    if failed:
        sys.exit(f"{failed} file(s) could not be read.")
    if not done:
        sys.exit("No PNG, JPEG or WebP files found.")


if __name__ == "__main__":
    main()
