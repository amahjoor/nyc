"""Pack the CC0 Kenney furniture used indoors into one indexed, palette-based download."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile
from subprocess import run

OUT = Path(__file__).resolve().parents[1] / "dist" / "assets" / "homes"
MODELS = """
bedBunk bedSingle bedDouble cabinetBedDrawerTable bookcaseOpen bookcaseOpenLow
loungeSofa loungeSofaLong loungeDesignSofa loungeChairRelax loungeDesignChair
tableCoffee tableCoffeeGlassSquare tableRound tableCross chairCushion chairModernCushion
kitchenCabinet kitchenCabinetDrawer kitchenCabinetUpper kitchenStove kitchenSink kitchenFridge
kitchenCoffeeMachine hoodModern stoolBar kitchenBar bathroomSink bathtub shower toilet bathroomMirror
washerDryerStacked desk chairDesk computerScreen books coatRackStanding plantSmall1 pottedPlant
lampRoundFloor lampSquareTable cabinetTelevision televisionModern benchCushionLow
cardboardBoxClosed radio trashcan sideTableDrawers
""".split()


def main(archive):
    if hashlib.sha256(Path(archive).read_bytes()).hexdigest() != "e67652d0932cee41683f74711c03d3e192a2af9979ef8e6b237711f5482d46b0":
        raise ValueError("Expected the original Kenney Furniture Kit 2.0 archive")
    OUT.mkdir(parents=True, exist_ok=True)
    models, palette = {}, {}
    with zipfile.ZipFile(archive) as pack:
        for name in MODELS:
            path = "Models/OBJ format/" + name
            for line in pack.read(path+".mtl").decode().splitlines():
                words = line.split()
                if words[:1] == ["newmtl"]:
                    material = words[1]
                if words[:1] == ["Kd"]:
                    palette[material] = "#" + "".join(f"{round(float(c)*255):02x}" for c in words[1:4])
            points, faces = [], {}
            for line in pack.read(path+".obj").decode().splitlines():
                words = line.split()
                if words[:1] == ["v"]:
                    points.append([float(v) for v in words[1:4]])
                if words[:1] == ["usemtl"]:
                    material = words[1]
                if words[:1] == ["f"]:
                    ids = [int(v.split("/")[0])-1 for v in words[1:]]
                    for i in range(1,len(ids)-1):
                        faces.setdefault(material, []).extend((ids[0],ids[i],ids[i+1]))
            bounds = [(min(axis),max(axis)) for axis in zip(*points)]
            vertices = [round(1000*(v-lo)/max(.00001,hi-lo)) for p in points for v,(lo,hi) in zip(p,bounds)]
            models[name] = [vertices,faces]
        (OUT / "LICENSE.txt").write_bytes(pack.read("License.txt"))
    (OUT / "furniture.json").write_text(json.dumps({"palette":palette, "models":models},separators=(",",":"))+"\n")
    for photo in ("haughwout-south", "72-greene", "101-spring", "28-30-greene"):
        original = OUT.parent / "references" / (photo + ".jpg")
        run(["magick", str(original), "-auto-orient", "-thumbnail", "384x384>", "-strip",
             "-quality", "84", str(OUT / (photo + ".webp"))], check=True)


if __name__ == "__main__":
    main(sys.argv[1])
