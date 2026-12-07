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
  if l.name:match("%-front$") or l.name:match("%-mask$") or l.name:match("%-light$") or l.name:match("%-shade$") or l.name:match("%-leaves$") or l.name == "wheel-turn" or l.name == "bowl-body" or l.name == "curtain-poses" or l.name == "evening-floor" then table.insert(overlays, l) end
end
for _, l in ipairs(overlays) do l.isVisible = false end
spr:saveCopyAs(app.fs.joinPath(outDir, scene .. ".png"))
print("exported " .. scene .. ".png")
for _, f in ipairs(overlays) do
  for _, l in ipairs(spr.layers) do l.isVisible = (l == f) end
  local output = app.fs.joinPath(outDir, scene .. "-" .. f.name .. ".png")
  if f.name == "curtain-poses" then
    -- A pair of painted panels per tile. The renderer samples the halves independently.
    local atlas = Image(59 * #f.layers, 65, ColorMode.RGB)
    for i, pose in ipairs(f.layers) do
      assert(tonumber(pose.name:sub(1, 2)) == i - 1, "Curtain poses must be in rod order")
      local cel = pose:cel(1)
      atlas:drawImage(cel.image, Point((i-1)*59 + cel.position.x-110, cel.position.y-18))
    end
    atlas:saveAs(output)
  else
    spr:saveCopyAs(output)
  end
  print("exported " .. scene .. "-" .. f.name .. ".png")
  if f.isGroup and f.name:match("%-leaves$") then
    -- Each 32×32 tile has the same socket at (16,16). The full leaf, including
    -- paint hidden by overlapping blades at rest, stays available when it turns.
    local config = assert(io.open("src/game/plant-rigs.json", "r"))
    local rig = json.decode(config:read("*a"))[f.name:gsub("%-leaves$", "Plant")]
    config:close()
    assert(#f.layers == #rig, "Plant artwork and joint count differ")
    local atlas = Image(32 * #rig, 32, ColorMode.RGB)
    for i, joint in ipairs(rig) do
      local layer = f.layers[i]
      assert(layer.name == joint.name, "Missing joint art: " .. joint.name)
      local cel = layer:cel(1)
      local x, y = 16 + cel.position.x - joint.x, 16 + cel.position.y - joint.y
      assert(x >= 0 and y >= 0 and x + cel.image.width <= 32 and y + cel.image.height <= 32)
      atlas:drawImage(cel.image, Point(32 * (i - 1) + x, y))
    end
    atlas:saveAs(app.fs.joinPath(outDir, scene .. "-" .. f.name:gsub("leaves$", "joints") .. ".png"))
  end
end
for _, l in ipairs(spr.layers) do l.isVisible = visible[l] end
spr:close()
