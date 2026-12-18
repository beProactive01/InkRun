#!/bin/zsh
cd "${0:A:h}"
"${BLENDER:-$HOME/Applications/Blender 5.2.4 LTS.app/Contents/MacOS/Blender}" -b --factory-startup --python-exit-code 1 --python props_forge.py
