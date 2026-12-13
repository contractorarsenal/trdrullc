#!/bin/sh
# tools/sheet.sh <dir> <out.jpg> <cell_w> <cell_h> <cols> files...
d=$1; out=$2; w=$3; h=$4; c=$5; shift 5
n=0; in=""; f=""; lay=""; lab=""
for x in "$@"; do in="$in -i $d/$x"; f="$f[$n]scale=$w:$h,setsar=1,pad=$((w+6)):$((h+6)):0:0:color=0x3355ff[v$n];"; lab="$lab[v$n]"; lay="$lay$((n%c*(w+6)))_$((n/c*(h+6)))|"; n=$((n+1)); done
ffmpeg -v error -y $in -filter_complex "$f${lab}xstack=inputs=$n:layout=${lay%|}:fill=0x3355ff" -frames:v 1 -q:v 3 $out
