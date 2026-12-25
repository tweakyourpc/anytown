#!/bin/bash
# Builds maps/heroes.webp, the Times Square ads for Christopher Davis's other
# projects, from the hero pictures in their public GitHub repos.
#   scripts/hero-sheet.sh DIR   DIR holds gamenight.png, morrowlamp.png and so on
set -euo pipefail
cd "$1"; T=$(mktemp -d); trap 'rm -r "$T"' EXIT
fit(){ convert "$1" -gravity "$2" -crop "$3" +repage -resize 1024x512! "$T/$4.png"; }
fit gamenight.png center 1600x800+0+0 0
# Morrowlamp's board is 3:2: its upper part, with the tag line moved up under it.
convert \( morrowlamp.png -crop 1536x694+0+0 +repage -resize 1024x463! \) \( -size 1024x49 xc:'#efd9ae' \( morrowlamp.png -crop 520x44+795+918 +repage -resize 520x44! \) -gravity center -composite \) -append "$T/1.png"
fit textstrata.png center 1774x887+0+0 2
fit portbroker.png north 1672x836+0+10 3
fit temporallens.png center 1731x909+0+0 4
fit vertexcity.png west 2000x1000+0+0 5
fit moonpaw.png south 1920x960+0+0 6
fit showrig.jpg center 2560x1280+0+0 7
fit outonparole.jpg center 1600x800+0+0 8
fit explainrig.png center 2560x1280+0+0 9
fit wordsmith.png center 1731x866+0+0 10
# Four tall posters share the last place.
B=DejaVu-Sans-Bold; F=DejaVu-Serif-Bold
convert \( morrowlamp.png -crop 604x186+48+30 +repage -resize 256x79! \) \( morrowlamp.png -crop 512x830+985+55 +repage -resize 256x433! \) -append "$T/a.png"
convert moonpaw.png -crop 540x1080+960+0 +repage -resize 256x512! -fill '#101532' -draw 'rectangle 0,384 256,512' -fill '#ffeccb' -font $F -gravity south -pointsize 34 -annotate +0+72 'Moonpaw' -annotate +0+34 'Meadows' -fill '#a9d0ff' -font $B -pointsize 12 -annotate +0+14 'PLAY IT IN YOUR BROWSER' "$T/b.png"
convert outonparole.jpg -crop 400x800+830+0 +repage -resize 256x512! -fill '#000000a0' -draw 'rectangle 0,0 256,128' -fill '#f4efe6' -font $B -gravity north -pointsize 44 -annotate +0+18 'OUT ON' -pointsize 41 -annotate +0+66 'PAROLE' "$T/c.png"
convert vertexcity.png -crop 480x960+1900+20 +repage -resize 256x512! -level 0,70% -fill '#000000b0' -draw 'rectangle 0,330 256,512' -fill white -font $B -gravity south -pointsize 42 -annotate +0+110 'VERTEX' -annotate +0+62 'CITY' -fill '#59e0ff' -pointsize 13 -annotate +0+34 'A REAL CITY, DRAWN AS LIGHT' "$T/d.png"
convert "$T"/{a,b,c,d}.png +append "$T/11.png"
montage "$T"/{0,1,2,3,4,5,6,7,8,9,10,11}.png -tile 4x3 -geometry 1024x512+0+0 "$T/sheet.png"
python3 -c "import sys;from PIL import Image;Image.open(sys.argv[1]).convert(\"RGB\").save(sys.argv[2],quality=80,method=6)" "$T/sheet.png" "$OLDPWD/maps/heroes.webp"
