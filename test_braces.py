import re

with open('Index.html', 'r') as f:
    html = f.read()

script_match = re.search(r'<script>(.*?)</script>', html, re.DOTALL)
script = script_match.group(1)

def check_braces(text):
    pattern = r"""(?x)
        (/\*.*?\*/) |
        (//[^\n]*) |
        ('(?:\\.|[^'])*') |
        ("(?:\\.|[^"])*") |
        (`(?:\\.|[^`])*`) |
        (/(?:\\.|[^/\n])+/[gimuy]*)
    """
    
    lines = text.split('\n')
    depth = 0
    for i, line in enumerate(lines):
        clean_line = re.sub(pattern, '', line)
        for char in clean_line:
            if char == '{': depth += 1
            elif char == '}': depth -= 1
        if i >= len(lines) - 50:
            print(f"{i+1:04d} | depth: {depth:3d} | {lines[i][:60]}")

check_braces(script)
