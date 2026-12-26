"""Spielbilder für die Karte aus losen Workshop-Texturen (nur lesen)."""
import os


# ---------- Spielgrafik-Fake: echte lose PNGs aus den Workshop-Mods (nur LESEN), sonst 404 ----------
WS = "C:/Program Files (x86)/Steam/steamapps/workshop/content/294100"
WS_TERRAIN = {   # TerrainDef -> Datei (relativ zu WS); nicht aufgefuehrt (Sand, Wasser, Eis, Bruecke, Schlamm) -> 404 = Ersatzfarbe
    "Soil": "1542284250/Textures/Terrain/Surfaces/Soil.png", "SoilRich": "1561838700/Textures/Terrain/Surfaces/SoilRichPatched.png",
    "Granite_Rough": "1817862464/Textures/Terrain/Surfaces/Stone/WDStoneTileRough.png", "WoodPlankFloor": "1817862464/Textures/Terrain/Surfaces/Wooden/WDWoodPlankFloor.png",
    "Gravel": "1542284250/Textures/Terrain/Surfaces/Gravel.png", "Mud": "1542284250/Textures/Terrain/Surfaces/Mossy.png"}
WS_THING = {     # ThingDef -> Datei; nicht aufgefuehrt (Wall, Door, Reuse, Generator ...) -> 404 = Farbkaestchen
    "Campfire": "1718190143/Textures/NewThings/Temperature/Firepit/StoneCampfire.png", "Bed": "1659631711/Textures/Things/Building/Furniture/DoublePillowBed/DoublePillowBed.png",
    "Table2x2": "1558635181/Textures/Things/Building/Table/RGK_Table2x2.png", "Stool": "1694750191/Textures/Things/Building/Art/DryadStool/DryadStool.png",
    "Shelf": "1558635181/Textures/Things/Building/Furniture/GL_TablewareShelf.png", "TorchLamp": "1541438614/Textures/Things/Building/Imperial/BuildingStyles/ImperialTorchLamp.png",
    "Plant_Grass": "1786466855/Textures/Plants/MutatedGrass/MutatedGrassA.png", "Plant_Bush": "1786466855/Textures/Plants/MutatedBush/MutatedBushA.png",
    "Plant_TreeOak": "1786466855/Textures/Plants/GnarledTree/GnarledTreeA.png", "Plant_Rice": "1841354677/Textures/Things/Plants/AB_GauGrass/AB_GauGrassA.png",
    "TableSmithing": "1558161673/Textures/Things/Building/RB_Beekeeping_Workbench_m.png"}
WS_TINT = {"WoodPlankFloor": (176, 124, 72), "Granite_Rough": (140, 136, 130)}
_WS_CACHE = {}


def ws_image(key):
    if key in _WS_CACHE:
        return _WS_CACHE[key]
    terr = key.startswith("tr_")
    rel = (WS_TERRAIN if terr else WS_THING).get(key[3:] if terr else key[2:])
    out = None
    if rel:
        try:
            import io
            from PIL import Image
            im = Image.open(os.path.join(WS, *rel.split("/"))).convert("RGBA")
            if terr:
                im = im.resize((64, 64), Image.LANCZOS)
                tint = WS_TINT.get(key[3:])                  # graue Texturen wie im Spiel mit der Materialfarbe einfaerben
                if tint:
                    from PIL import ImageChops
                    im = ImageChops.multiply(im, Image.new("RGBA", im.size, tint + (255,)))
            elif max(im.size) > 256:
                im.thumbnail((256, 256), Image.LANCZOS)
            buf = io.BytesIO(); im.save(buf, "PNG"); out = buf.getvalue()
        except Exception as e:                          # Datei/PIL fehlt -> 404, Seite nutzt Ersatz
            print("ws_image:", key, e)
    _WS_CACHE[key] = out
    return out
