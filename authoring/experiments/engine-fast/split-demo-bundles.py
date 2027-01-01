"""Extract original demo constants without modifying embedded image bytes; v87 only."""
from pathlib import Path

root = Path(__file__).resolve().parents[3] / "dist" / "workbench-live"
entry = root / "index-trace-registered-v1.js"
s = entry.read_text()
anchors = [
    ('Yv="2.0",_v="Current of Three"', 'current-of-three', 'uZ'),
    ('l9="2.0",c9="Fourfold Eclipse / Hard-Edge Wingbeat"', 'hard-edge-wingbeat', 'AZ'),
    ('I9="2.0",b9="Fourfold Eclipse / Matte Black"', 'matte-black', 'hZ'),
    ('U9="2.0",W9="Afterimage Butterfly / Silver Duet"', 'silver-duet', 'pZ'),
    ('X9={"zone-0":{zoneId:"zone-0",originalId:"shoal"', 'waveform-calibration', 'EZ'),
]
starts = [s.index(a) for a, _, _ in anchors] + [s.index(';\n\nconst dockStyle78=')]
parts = []
for i, (_, name, symbol) in enumerate(anchors):
    segment = s[starts[i]:starts[i + 1]]
    if i < len(anchors) - 1:
        assert segment.endswith(',')
        segment = segment[:-1]
    assert segment.endswith('Symbol.toStringTag,{value:"Module"}))')
    parts.append((name, 'const ' + segment + ';\nexport default ' + symbol + '.default;\n'))
    ref = 'Promise.resolve().then(()=>'+symbol+')'
    assert s.count(ref) == 1, symbol
s = s[:starts[0] - 1] + s[starts[-1]:]
for name, content in parts:
    (root / "demo-data" / (name + ".mjs")).write_text(content)
for _, name, symbol in anchors:
    s = s.replace('Promise.resolve().then(()=>'+symbol+')', 'import("./demo-data/'+name+'.mjs")')
entry.write_text(s)
