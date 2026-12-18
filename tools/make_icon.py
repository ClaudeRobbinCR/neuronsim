"""Generate src/NeuroSim/icon.ico — the NeuroSim neuron-network mark."""
from PIL import Image, ImageDraw

S = 4  # supersampling
SIZE = 256 * S
img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

def u(v):  # 0..256 design units -> px
    return v * S

# rounded-square tile
d.rounded_rectangle([u(6), u(6), u(250), u(250)], radius=u(52),
                    fill=(20, 27, 51, 255), outline=(38, 48, 90, 255), width=u(3))

nodes_in = [(58, 66), (58, 190)]
center = (128, 128)
nodes_out = [(198, 66), (198, 190)]
edges = [
    (nodes_in[0], center, (34, 211, 238, 255)),
    (nodes_in[1], center, (251, 113, 133, 255)),
    (center, nodes_out[0], (52, 211, 153, 255)),
    (center, nodes_out[1], (251, 191, 36, 255)),
]
for (x1, y1), (x2, y2), col in edges:
    d.line([u(x1), u(y1), u(x2), u(y2)], fill=col, width=u(9))

for (x, y), col in zip(nodes_in, [(34, 211, 238, 255), (251, 113, 133, 255)]):
    d.ellipse([u(x-17), u(y-17), u(x+17), u(y+17)], fill=col)
for (x, y), col in zip(nodes_out, [(52, 211, 153, 255), (251, 191, 36, 255)]):
    d.ellipse([u(x-17), u(y-17), u(x+17), u(y+17)], fill=col)
d.ellipse([u(center[0]-30), u(center[1]-30), u(center[0]+30), u(center[1]+30)],
          fill=(167, 139, 250, 255))

img = img.resize((256, 256), Image.LANCZOS)
img.save("src/NeuroSim/icon.ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print("wrote src/NeuroSim/icon.ico")
