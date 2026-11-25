-- Export one .aseprite scene to PNGs for the web app.
-- <scene>.png = all visible layers except those named "*-front" or "*-mask";
-- <scene>-<layer>.png = each "*-front" layer alone (drawn over Daisy at runtime) and each
-- "*-mask" layer alone (white where the code may paint, e.g. the sky behind window glass).
-- params: file=<art/scene.aseprite>, out=<public/game>
local file, outDir = app.params.file, app.params.out
local spr = app.open(file)
local scene = app.fs.fileTitle(file)
local visible, fronts = {}, {}
for _, l in ipairs(spr.layers) do
  visible[l] = l.isVisible
  if l.name:match("%-front$") or l.name:match("%-mask$") then table.insert(fronts, l) end
end
for _, l in ipairs(fronts) do l.isVisible = false end
spr:saveCopyAs(app.fs.joinPath(outDir, scene .. ".png"))
print("exported " .. scene .. ".png")
for _, f in ipairs(fronts) do
  for _, l in ipairs(spr.layers) do l.isVisible = (l == f) end
  spr:saveCopyAs(app.fs.joinPath(outDir, scene .. "-" .. f.name .. ".png"))
  print("exported " .. scene .. "-" .. f.name .. ".png")
end
for _, l in ipairs(spr.layers) do l.isVisible = visible[l] end
spr:close()
