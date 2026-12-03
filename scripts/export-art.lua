-- Export one .aseprite scene to PNGs for the web app.
-- <scene>.png = visible base art without the front, mask, shade, or light overlays;
-- <scene>-<layer>.png = each "*-front" layer alone (drawn over Daisy at runtime) and each
-- "*-mask" layer alone (white where the code may paint, e.g. the sky behind window glass).
-- The wheel, dish and two foliage layers move independently in the room.
-- params: file=<art/scene.aseprite>, out=<public/game>
local file, outDir = app.params.file, app.params.out
local spr = app.open(file)
local scene = app.fs.fileTitle(file)
local visible, overlays = {}, {}
for _, l in ipairs(spr.layers) do
  visible[l] = l.isVisible
  if l.name:match("%-front$") or l.name:match("%-mask$") or l.name:match("%-light$") or l.name:match("%-shade$") or l.name:match("%-leaves$") or l.name == "wheel-turn" or l.name == "bowl-body" then table.insert(overlays, l) end
end
for _, l in ipairs(overlays) do l.isVisible = false end
spr:saveCopyAs(app.fs.joinPath(outDir, scene .. ".png"))
print("exported " .. scene .. ".png")
for _, f in ipairs(overlays) do
  for _, l in ipairs(spr.layers) do l.isVisible = (l == f) end
  spr:saveCopyAs(app.fs.joinPath(outDir, scene .. "-" .. f.name .. ".png"))
  print("exported " .. scene .. "-" .. f.name .. ".png")
end
for _, l in ipairs(spr.layers) do l.isVisible = visible[l] end
spr:close()
