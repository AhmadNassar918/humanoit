import json
import sys
import zipfile
from pathlib import Path

import cv2

cv2.imwrite(
    "newthumb.jpg",
    cv2.resize(
        cv2.imread("preview-front.png"), (240, 240), interpolation=cv2.INTER_AREA
    ),
)
src = Path(sys.argv[1])
key = "bound"
cfg = json.load(open(key + ".json"))

with (
    zipfile.ZipFile(src) as old,
    zipfile.ZipFile(
        "trial.humanoit", "w", compression=zipfile.ZIP_DEFLATED, compresslevel=2
    ) as new,
):
    for file in old.namelist():
        b = old.read(file)
        if file == "project.json":
            s = json.loads(b)
            s["name"] = "Beard photo fit"
            s["look"].update(cfg)
            b = json.dumps(s, ensure_ascii=False, separators=(",", ":")).encode()
        elif file == "thumbnail.jpg":
            b = Path("newthumb.jpg").read_bytes()
        new.writestr(file, b)
with zipfile.ZipFile(src) as old, zipfile.ZipFile("trial.humanoit") as new:
    assert new.testzip() == None
    for k in old.namelist():
        if k not in ["project.json", "thumbnail.jpg"]:
            assert old.read(k) == new.read(k)
    t = json.loads(new.read("project.json"))
    s = json.loads(old.read("project.json"))
    assert {k: v for k, v in t.items() if k not in ["name", "look"]} == {
        k: v for k, v in s.items() if k not in ["name", "look"]
    }
    assert {k: v for k, v in t["look"].items() if k not in cfg} == {
        k: v for k, v in s["look"].items() if k not in cfg
    }
    print(t["name"], len(t["look"]["faceGroom"]), t["look"]["fiberRecipe"])
